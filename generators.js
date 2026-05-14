// pattern: functional core
// Hub STL and blade template SVG generators

const jscad = require("@jscad/modeling");
const { cylinder } = jscad.primitives;
const { subtract, union } = jscad.booleans;
const { translate, rotateZ, rotateX, rotateY } = jscad.transforms;
const { extrudeFromSlices, slice } = jscad.extrusions;
const stlSerializer = require("@jscad/stl-serializer");

// --- Hub STL Generator ---

function generateHubSTL(params) {
  const {
    socketCount = 3,
    socketDiameter = 6.35,
    hubDiameter = 30,
    hubHeight = 25,
    shaftBore = 2,
    socketDepth = 12,
    socketPCD = hubDiameter - 4,
  } = params;

  const segments = 36;

  // Main hub cylinder, centered on origin
  let hub = cylinder({
    radius: hubDiameter / 2,
    height: hubHeight,
    segments,
    center: [0, 0, 0],
  });

  // Subtract central shaft bore
  const bore = cylinder({
    radius: shaftBore / 2,
    height: hubHeight + 2, // extend for clean boolean cut
    segments,
    center: [0, 0, 0],
  });
  hub = subtract(hub, bore);

  // Subtract socket holes from top face
  // Hub is centered at z=0, so top face is at z = hubHeight/2.
  // Socket starts at top face and goes socketDepth down.
  // Socket cylinder center z = hubHeight/2 - socketDepth/2
  const socketCenterZ = hubHeight / 2 - socketDepth / 2;
  const socketRadius = socketDiameter / 2;
  const pcdRadius = socketPCD / 2;

  for (let i = 0; i < socketCount; i++) {
    const angle = (2 * Math.PI * i) / socketCount;
    const x = pcdRadius * Math.cos(angle);
    const y = pcdRadius * Math.sin(angle);

    const socket = cylinder({
      radius: socketRadius,
      height: socketDepth + 1, // slight overcut for clean boolean
      segments,
      center: [0, 0, 0],
    });

    hub = subtract(hub, translate([x, y, socketCenterZ], socket));
  }

  // Serialize to binary STL
  const rawData = stlSerializer.serialize({ binary: true }, hub);

  // rawData is an array of ArrayBuffers — concatenate into one Buffer
  const buffers = rawData.map((ab) => Buffer.from(ab));
  return Buffer.concat(buffers);
}

// --- Airfoil math (ported from blade-generator.fs) ---

function nacaThickness(x, t) {
  // Modified trailing edge coefficient for closed TE (sum = 0)
  return (
    (t / 0.2) *
    (0.2969 * Math.sqrt(x) -
      0.126 * x -
      0.3516 * x ** 2 +
      0.2843 * x ** 3 -
      0.1036 * x ** 4)
  );
}

function nacaCamber(x, m, p) {
  let yc = 0;
  let dycdx = 0;

  if (m > 0 && p > 0) {
    if (x <= p) {
      yc = (m / p ** 2) * (2 * p * x - x ** 2);
      dycdx = ((2 * m) / p ** 2) * (p - x);
    } else {
      yc = (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x ** 2);
      dycdx = ((2 * m) / (1 - p) ** 2) * (p - x);
    }
  }

  return { yc, dycdx };
}

function nacaUpperLower(m, p, t, nPoints) {
  const upper = [];
  const lower = [];

  for (let i = 0; i <= nPoints; i++) {
    // Cosine spacing for more points near LE
    const beta = (Math.PI * i) / nPoints;
    const x = 0.5 * (1 - Math.cos(beta));

    const yt = nacaThickness(x, t);
    const camber = nacaCamber(x, m, p);
    const theta = Math.atan2(camber.dycdx, 1);

    upper.push([x - yt * Math.sin(theta), camber.yc + yt * Math.cos(theta)]);
    lower.push([x + yt * Math.sin(theta), camber.yc - yt * Math.cos(theta)]);
  }

  return { upper, lower };
}

function flatUpperLower(camber, t, nPoints) {
  const upper = [];
  const lower = [];
  for (let i = 0; i <= nPoints; i++) {
    const x = i / nPoints;
    const yU =
      4 * camber * x * (1 - x) + t * 0.5 * (1 - (2 * x - 1) ** 2);
    const yL =
      4 * camber * 0.3 * x * (1 - x) - t * 0.2 * (1 - (2 * x - 1) ** 2);
    upper.push([x, yU]);
    lower.push([x, yL]);
  }
  return { upper, lower };
}

function plateUpperLower(t, nPoints) {
  const upper = [];
  const lower = [];
  const halfT = t / 2;
  for (let i = 0; i <= nPoints; i++) {
    const x = i / nPoints;
    const taper = 1 - (2 * x - 1) ** 4;
    upper.push([x, halfT * taper]);
    lower.push([x, -halfT * taper]);
  }
  return { upper, lower };
}

function getUpperLower(profile, thickness, nPoints) {
  switch (profile) {
    case "naca2412":
      return nacaUpperLower(0.02, 0.4, thickness, nPoints);
    case "naca4412":
      return nacaUpperLower(0.04, 0.4, thickness, nPoints);
    case "naca6412":
      return nacaUpperLower(0.06, 0.4, thickness, nPoints);
    case "clark-y":
      return nacaUpperLower(0.035, 0.3, thickness, nPoints);
    case "flat-cambered":
      return flatUpperLower(0.04, thickness, nPoints);
    case "flat-plate":
    default:
      return plateUpperLower(thickness, nPoints);
  }
}

// --- Blade Template SVG Generator ---

function generateBladeTemplateSVG(params) {
  const {
    bladeLength,
    chordRoot,
    chordTip,
    airfoilProfile = "naca4412",
    thickness = 10,
  } = params;

  const t = thickness / 100; // convert percentage to fraction
  const nPoints = 60;

  // Compute airfoil profiles at root, mid, and tip
  const rootChord = chordRoot;
  const midChord = (chordRoot + chordTip) / 2;
  const tipChord = chordTip;

  const rootProfile = getUpperLower(airfoilProfile, t, nPoints);
  const midProfile = getUpperLower(airfoilProfile, t, nPoints);
  const tipProfile = getUpperLower(airfoilProfile, t, nPoints);

  // Layout: planform on left, cross-sections stacked on right
  const margin = 15;
  const sectionGap = 15;
  const labelHeight = 8;

  // Planform dimensions
  const planformWidth = Math.max(chordRoot, chordTip);
  const planformHeight = bladeLength;

  // Cross-section area — each profile is drawn at actual chord scale
  const maxProfileChord = rootChord;
  const profileAreaX = margin + planformWidth + margin + 10;
  const maxProfileThickness = rootChord * t * 2.5; // generous space

  // Total SVG size
  const totalWidth =
    profileAreaX + maxProfileChord + margin;
  const totalHeight =
    margin +
    planformHeight +
    margin +
    20; // extra for labels

  // Helper: build SVG path from point arrays (scaled by chord)
  function airfoilPath(profile, chord, offsetX, offsetY) {
    const { upper, lower } = profile;
    // Upper surface LE to TE, then lower surface TE to LE (closed shape)
    const pts = [];
    for (const [x, y] of upper) {
      pts.push([offsetX + x * chord, offsetY - y * chord]);
    }
    for (let i = lower.length - 1; i >= 0; i--) {
      pts.push([offsetX + lower[i][0] * chord, offsetY - lower[i][1] * chord]);
    }
    let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
    }
    d += " Z";
    return d;
  }

  // Build SVG
  const lines = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}mm" height="${totalHeight}mm" viewBox="0 0 ${totalWidth} ${totalHeight}">`
  );
  lines.push(
    `<style>
    .outline { fill: none; stroke: #000; stroke-width: 0.5; }
    .airfoil { fill: #dde; stroke: #336; stroke-width: 0.3; }
    .dim { font-family: sans-serif; font-size: 3px; fill: #333; }
    .label { font-family: sans-serif; font-size: 3.5px; fill: #000; font-weight: bold; }
    .scalebar { fill: none; stroke: #000; stroke-width: 0.4; }
  </style>`
  );

  // --- Planform outline (trapezoid) ---
  // Root at bottom, tip at top. Centered horizontally within planformWidth area.
  const planformX = margin;
  const planformY = margin;

  const rootLeft = planformX + (planformWidth - chordRoot) / 2;
  const rootRight = rootLeft + chordRoot;
  const tipLeft = planformX + (planformWidth - chordTip) / 2;
  const tipRight = tipLeft + chordTip;

  // Trapezoid: tip-left, tip-right, root-right, root-left
  const trapY0 = planformY; // tip (top of SVG)
  const trapY1 = planformY + bladeLength; // root (bottom)

  lines.push(
    `<path class="outline" d="M ${tipLeft.toFixed(2)} ${trapY0.toFixed(2)} L ${tipRight.toFixed(2)} ${trapY0.toFixed(2)} L ${rootRight.toFixed(2)} ${trapY1.toFixed(2)} L ${rootLeft.toFixed(2)} ${trapY1.toFixed(2)} Z" />`
  );

  // Planform labels
  lines.push(
    `<text class="label" x="${planformX + planformWidth / 2}" y="${trapY1 + labelHeight}" text-anchor="middle">Planform — blade length: ${bladeLength}mm</text>`
  );

  // Dimension: root chord
  const dimRootY = trapY1 + 4;
  lines.push(
    `<line class="scalebar" x1="${rootLeft}" y1="${dimRootY}" x2="${rootRight}" y2="${dimRootY}" />`
  );
  lines.push(
    `<text class="dim" x="${(rootLeft + rootRight) / 2}" y="${dimRootY + 3.5}" text-anchor="middle">root: ${chordRoot}mm</text>`
  );

  // Dimension: tip chord
  const dimTipY = trapY0 - 2;
  lines.push(
    `<line class="scalebar" x1="${tipLeft}" y1="${dimTipY}" x2="${tipRight}" y2="${dimTipY}" />`
  );
  lines.push(
    `<text class="dim" x="${(tipLeft + tipRight) / 2}" y="${dimTipY - 1}" text-anchor="middle">tip: ${chordTip}mm</text>`
  );

  // Dimension: blade length (vertical, on right side of planform)
  const dimLenX = rootRight + 5;
  lines.push(
    `<line class="scalebar" x1="${dimLenX}" y1="${trapY0}" x2="${dimLenX}" y2="${trapY1}" />`
  );
  lines.push(
    `<text class="dim" x="${dimLenX + 1}" y="${(trapY0 + trapY1) / 2}" transform="rotate(90, ${dimLenX + 1}, ${(trapY0 + trapY1) / 2})" text-anchor="middle">${bladeLength}mm</text>`
  );

  // --- Cross-section profiles ---
  const sections = [
    { label: `Root (chord ${rootChord}mm)`, chord: rootChord, profile: rootProfile },
    { label: `Mid (chord ${midChord.toFixed(1)}mm)`, chord: midChord, profile: midProfile },
    { label: `Tip (chord ${tipChord}mm)`, chord: tipChord, profile: tipProfile },
  ];

  let sectionY = margin;
  for (const sec of sections) {
    const profileHeight = sec.chord * t * 2 + 10; // approximate vertical space needed
    const centerY = sectionY + profileHeight / 2 + 5;

    // Draw airfoil at actual scale
    const pathD = airfoilPath(sec.profile, sec.chord, profileAreaX, centerY);
    lines.push(`<path class="airfoil" d="${pathD}" />`);

    // Label
    lines.push(
      `<text class="label" x="${profileAreaX}" y="${sectionY + 3}">${sec.label}</text>`
    );

    // Chord line
    lines.push(
      `<line class="scalebar" x1="${profileAreaX}" y1="${centerY}" x2="${profileAreaX + sec.chord}" y2="${centerY}" stroke-dasharray="1,1" />`
    );

    sectionY += profileHeight + sectionGap + labelHeight;
  }

  // --- 10mm scale bar ---
  const scaleBarX = margin;
  const scaleBarY = totalHeight - 8;
  lines.push(
    `<line class="scalebar" x1="${scaleBarX}" y1="${scaleBarY}" x2="${scaleBarX + 10}" y2="${scaleBarY}" />`
  );
  lines.push(
    `<line class="scalebar" x1="${scaleBarX}" y1="${scaleBarY - 1.5}" x2="${scaleBarX}" y2="${scaleBarY + 1.5}" />`
  );
  lines.push(
    `<line class="scalebar" x1="${scaleBarX + 10}" y1="${scaleBarY - 1.5}" x2="${scaleBarX + 10}" y2="${scaleBarY + 1.5}" />`
  );
  lines.push(
    `<text class="dim" x="${scaleBarX + 5}" y="${scaleBarY + 4}" text-anchor="middle">10mm</text>`
  );

  // Profile info
  lines.push(
    `<text class="dim" x="${totalWidth - margin}" y="${totalHeight - 3}" text-anchor="end">Profile: ${airfoilProfile}, thickness: ${thickness}%</text>`
  );

  lines.push("</svg>");
  return lines.join("\n");
}

// --- Blade + Hub STL Generator (local, no OnShape) ---

function generateBladeSTL(params) {
  const {
    bladeCount = 3,
    bladeLength = 150,
    chordRoot = 40,
    chordTip = 20,
    pitchAngle = 15,
    twist = 0,
    thickness = 10,
    airfoilProfile = "naca4412",
    hubDiameter = 30,
    hubHeight = 25,
    shaftBore = 2,
  } = params;

  const t = thickness / 100;
  const nSpanSlices = 12; // slices along blade span
  const nProfilePts = 30; // points per airfoil surface (upper + lower)
  const deg = Math.PI / 180;

  // Generate a single blade as an extruded loft
  function makeBlade() {
    // Airfoil points at normalized chord (0-1 x-range), returned as closed loop
    function airfoilLoop(chord, pitchDeg) {
      const profile = getUpperLower(airfoilProfile, t, nProfilePts);
      const pts = [];
      // Upper surface LE to TE
      for (const [x, y] of profile.upper) {
        pts.push([x - 0.25, y]); // shift so quarter-chord is at origin (pitch axis)
      }
      // Lower surface TE to LE
      for (let i = profile.lower.length - 1; i >= 0; i--) {
        pts.push([profile.lower[i][0] - 0.25, profile.lower[i][1]]);
      }
      // Scale by chord and rotate by pitch
      const rad = pitchDeg * deg;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      return pts.map(([x, y]) => {
        const sx = x * chord;
        const sy = y * chord;
        return [sx * cos - sy * sin, sx * sin + sy * cos];
      });
    }

    // Build slices along the span (Y axis = radial direction)
    // Blade starts at hub outer radius, extends bladeLength outward
    const rStart = hubDiameter / 2;

    // Base slice for extrudeFromSlices
    const baseLoop = airfoilLoop(chordRoot, pitchAngle);
    const basePts3D = baseLoop.map(([x, y]) => [x, y, 0]);
    const baseSlice = slice.fromPoints(basePts3D);

    const blade = extrudeFromSlices({
      numberOfSlices: nSpanSlices,
      callback: (progress) => {
        // Interpolate chord and pitch along span
        const chord = chordRoot + (chordTip - chordRoot) * progress;
        const localPitch = pitchAngle + twist * progress; // twist adds toward tip
        const r = rStart + bladeLength * progress;

        const loop = airfoilLoop(chord, localPitch);
        // Place slice at radial position r along Z axis (we'll rotate later)
        return slice.fromPoints(loop.map(([x, y]) => [x, y, r]));
      },
    }, baseSlice);

    return blade;
  }

  // Generate a single blade — hub is printed separately via generateHubSTL
  const blade = makeBlade();

  const rawData = stlSerializer.serialize({ binary: true }, blade);
  return Buffer.concat(rawData.map((ab) => Buffer.from(ab)));
}

module.exports = { generateHubSTL, generateBladeTemplateSVG, generateBladeSTL };
