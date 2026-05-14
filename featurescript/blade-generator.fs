FeatureScript 2909;
import(path : "onshape/std/common.fs", version : "2909.0");

// KidWind Blade Generator
// Parametric wind turbine blade + hub for KidWind competition

// --- NACA 4-digit airfoil math ---

function nacaThickness(x is number, t is number) returns number
{
    // Modified trailing edge coefficient for closed TE (sum = 0)
    return (t / 0.2) * (0.2969 * sqrt(x) - 0.1260 * x - 0.3516 * (x ^ 2)
        + 0.2843 * (x ^ 3) - 0.1036 * (x ^ 4));
}

function nacaCamber(x is number, m is number, p is number) returns map
{
    var yc = 0;
    var dycdx = 0;

    if (m > 0 && p > 0)
    {
        if (x <= p)
        {
            yc = (m / (p ^ 2)) * (2 * p * x - (x ^ 2));
            dycdx = (2 * m / (p ^ 2)) * (p - x);
        }
        else
        {
            yc = (m / ((1 - p) ^ 2)) * ((1 - 2 * p) + 2 * p * x - (x ^ 2));
            dycdx = (2 * m / ((1 - p) ^ 2)) * (p - x);
        }
    }

    return { "yc" : yc, "dycdx" : dycdx };
}

// Returns { "upper" : [...], "lower" : [...] } — each is LE-to-TE point arrays
function nacaUpperLower(m is number, p is number, t is number, nPoints is number) returns map
{
    var upper = [];
    var lower = [];

    for (var i = 0; i <= nPoints; i += 1)
    {
        // Cosine spacing for more points near LE
        var beta = PI * radian * i / nPoints;
        var x = 0.5 * (1 - cos(beta));

        var yt = nacaThickness(x, t);
        var camber = nacaCamber(x, m, p);
        var theta = atan2(camber.dycdx, 1);

        upper = append(upper, [
            x - yt * sin(theta),
            camber.yc + yt * cos(theta)
        ]);
        lower = append(lower, [
            x + yt * sin(theta),
            camber.yc - yt * cos(theta)
        ]);
    }

    return { "upper" : upper, "lower" : lower };
}

function flatUpperLower(camber is number, t is number, nPoints is number) returns map
{
    var upper = [];
    var lower = [];
    for (var i = 0; i <= nPoints; i += 1)
    {
        var x = i / nPoints;
        var yU = 4 * camber * x * (1 - x) + t * 0.5 * (1 - ((2 * x - 1) ^ 2));
        var yL = 4 * camber * 0.3 * x * (1 - x) - t * 0.2 * (1 - ((2 * x - 1) ^ 2));
        upper = append(upper, [x, yU]);
        lower = append(lower, [x, yL]);
    }
    return { "upper" : upper, "lower" : lower };
}

function plateUpperLower(t is number, nPoints is number) returns map
{
    var upper = [];
    var lower = [];
    var halfT = t / 2;
    for (var i = 0; i <= nPoints; i += 1)
    {
        var x = i / nPoints;
        var taper = 1 - ((2 * x - 1) ^ 4);
        upper = append(upper, [x, halfT * taper]);
        lower = append(lower, [x, -halfT * taper]);
    }
    return { "upper" : upper, "lower" : lower };
}

function getUpperLower(profile is AirfoilProfile, thickness is number, nPoints is number) returns map
{
    if (profile == AirfoilProfile.NACA2412)
        return nacaUpperLower(0.02, 0.4, thickness, nPoints);
    if (profile == AirfoilProfile.NACA4412)
        return nacaUpperLower(0.04, 0.4, thickness, nPoints);
    if (profile == AirfoilProfile.NACA6412)
        return nacaUpperLower(0.06, 0.4, thickness, nPoints);
    if (profile == AirfoilProfile.CLARK_Y)
        return nacaUpperLower(0.035, 0.3, thickness, nPoints);
    if (profile == AirfoilProfile.FLAT_CAMBERED)
        return flatUpperLower(0.04, thickness, nPoints);
    return plateUpperLower(thickness, nPoints);
}

// --- Enums ---

export enum AirfoilProfile
{
    annotation { "Name" : "NACA 2412" }
    NACA2412,
    annotation { "Name" : "NACA 4412" }
    NACA4412,
    annotation { "Name" : "NACA 6412" }
    NACA6412,
    annotation { "Name" : "Clark Y" }
    CLARK_Y,
    annotation { "Name" : "Flat cambered" }
    FLAT_CAMBERED,
    annotation { "Name" : "Flat plate" }
    FLAT_PLATE
}

export enum BuildMethod
{
    annotation { "Name" : "Fully 3D printed" }
    FULL_PRINT,
    annotation { "Name" : "3D hub + balsa blades" }
    HYBRID,
    annotation { "Name" : "All balsa" }
    ALL_BALSA
}

// --- Feature definition ---

annotation { "Feature Type Name" : "KidWind Blade Generator" }
export const kidwindBladeGenerator = defineFeature(function(context is Context, id is Id, definition is map)
    precondition
    {
        annotation { "Name" : "Blade count" }
        isInteger(definition.bladeCount, { (unitless) : [2, 3, 6] } as IntegerBoundSpec);

        annotation { "Name" : "Blade length" }
        isLength(definition.bladeLength, { (millimeter) : [60, 150, 250] } as LengthBoundSpec);

        annotation { "Name" : "Chord at root" }
        isLength(definition.chordRoot, { (millimeter) : [15, 40, 80] } as LengthBoundSpec);

        annotation { "Name" : "Chord at tip" }
        isLength(definition.chordTip, { (millimeter) : [5, 20, 60] } as LengthBoundSpec);

        annotation { "Name" : "Pitch angle (root)" }
        isAngle(definition.pitchAngle, { (degree) : [5, 15, 35] } as AngleBoundSpec);

        annotation { "Name" : "Twist (root to tip)" }
        isAngle(definition.twist, { (degree) : [0, 10, 25] } as AngleBoundSpec);

        annotation { "Name" : "Thickness (% of chord)" }
        isReal(definition.thicknessPct, { (unitless) : [0.04, 0.10, 0.20] } as RealBoundSpec);

        annotation { "Name" : "Hub diameter" }
        isLength(definition.hubDiameter, { (millimeter) : [15, 30, 60] } as LengthBoundSpec);

        annotation { "Name" : "Hub height" }
        isLength(definition.hubHeight, { (millimeter) : [15, 25, 50] } as LengthBoundSpec);

        annotation { "Name" : "Airfoil profile" }
        definition.airfoilProfile is AirfoilProfile;

        annotation { "Name" : "Build method" }
        definition.buildMethod is BuildMethod;
    }
    {
        var hubRadius = definition.hubDiameter / 2;
        var hubHeight = definition.hubHeight;
        var bladeLength = definition.bladeLength;
        var bladeCount = definition.bladeCount;
        var shaftBore = 2 * millimeter;
        var nSections = 5;
        var nProfilePoints = 20;

        var topPlaneQuery = qCreatedBy(makeId("Top"), EntityType.FACE);

        // === HUB ===
        var hubSketchId = id + "hubSketch";
        var hubSketch = newSketch(context, hubSketchId, {
            "sketchPlane" : topPlaneQuery
        });

        skCircle(hubSketch, "hubOuter", {
            "center" : vector(0, 0) * millimeter,
            "radius" : hubRadius
        });

        skCircle(hubSketch, "shaftBore", {
            "center" : vector(0, 0) * millimeter,
            "radius" : shaftBore / 2
        });

        skSolve(hubSketch);

        opExtrude(context, id + "hubExtrude", {
            "entities" : qSketchRegion(hubSketchId),
            "direction" : vector(0, 0, 1),
            "endBound" : BoundingType.BLIND,
            "endDepth" : hubHeight / 2,
            "startBound" : BoundingType.BLIND,
            "startDepth" : hubHeight / 2
        });

        // === BLADES ===
        var sectionFaces = [];

        for (var s = 0; s < nSections; s += 1)
        {
            var spanFraction = s / (nSections - 1);
            var radialPos = hubRadius + spanFraction * bladeLength;
            var chord = definition.chordRoot * (1 - spanFraction) + definition.chordTip * spanFraction;
            var sectionPitch = definition.pitchAngle - spanFraction * definition.twist;

            var surfaces = getUpperLower(definition.airfoilProfile, definition.thicknessPct, nProfilePoints);

            // Create construction plane at this span station
            var basePlane = plane(
                vector(radialPos, 0 * millimeter, 0 * millimeter),
                vector(1, 0, 0),
                vector(0, 1, 0)
            );
            var rotatedPlane = plane(
                basePlane.origin,
                basePlane.normal,
                rotationMatrix3d(basePlane.normal, sectionPitch) * basePlane.x
            );

            var planeId = id + ("sectionPlane" ~ s);
            opPlane(context, planeId, {
                "plane" : rotatedPlane,
                "size" : chord * 3
            });

            var sectionId = id + ("section" ~ s);
            var sectionSketch = newSketch(context, sectionId, {
                "sketchPlane" : qCreatedBy(planeId, EntityType.FACE)
            });

            // Upper surface spline (LE to TE)
            var upperPts = [];
            for (var i = 0; i < size(surfaces.upper); i += 1)
            {
                var pt = surfaces.upper[i];
                upperPts = append(upperPts, vector((pt[0] - 0.25) * chord, pt[1] * chord));
            }

            // Lower surface spline (LE to TE)
            var lowerPts = [];
            for (var i = 0; i < size(surfaces.lower); i += 1)
            {
                var pt = surfaces.lower[i];
                lowerPts = append(lowerPts, vector((pt[0] - 0.25) * chord, pt[1] * chord));
            }

            skFitSpline(sectionSketch, "upper" ~ s, {
                "points" : upperPts
            });

            skFitSpline(sectionSketch, "lower" ~ s, {
                "points" : lowerPts
            });

            skSolve(sectionSketch);
            sectionFaces = append(sectionFaces, qSketchRegion(sectionId));
        }

        if (size(sectionFaces) >= 2)
        {
            opLoft(context, id + "bladeLoft", {
                "profileSubqueries" : sectionFaces,
                "bodyType" : ToolBodyType.SOLID
            });
        }

        // Clean up construction planes and sketches
        for (var s = 0; s < nSections; s += 1)
        {
            opDeleteBodies(context, id + ("cleanPlane" ~ s), {
                "entities" : qUnion([
                    qCreatedBy(id + ("sectionPlane" ~ s), EntityType.BODY),
                    qCreatedBy(id + ("section" ~ s), EntityType.BODY)
                ])
            });
        }

        // Merge hub + blade loft into a single body for clean STL export
        opBoolean(context, id + "union", {
            "tools" : qCreatedBy(id + "bladeLoft", EntityType.BODY),
            "targets" : qCreatedBy(id + "hubExtrude", EntityType.BODY),
            "operationType" : BooleanOperationType.UNION
        });

        // Blade patterning is handled by a separate Circular Pattern feature
        // in the Part Studio (OnShape built-in, updated via API to match bladeCount).
        // The boolean union above means the pattern duplicates the unified hub+blade body.

        // === BLADE SLOTS (hybrid mode) ===
        if (definition.buildMethod == BuildMethod.HYBRID)
        {
            // Single slot along +X; additional slots get cut via hub transform below
            var slotWidth = 2 * millimeter;
            var slotDepth = 8 * millimeter;

            for (var i = 0; i < bladeCount; i += 1)
            {
                var slotAngle = (2 * PI * radian * i) / bladeCount;

                var slotPlaneId = id + ("slotPlane" ~ i);
                opPlane(context, slotPlaneId, {
                    "plane" : plane(
                        vector(0 * meter, 0 * meter, 0 * meter),
                        vector(0, 0, 1),
                        rotationMatrix3d(vector(0, 0, 1), slotAngle) * vector(1, 0, 0)
                    ),
                    "size" : hubRadius * 4
                });

                var slotSketchId = id + ("slotSketch" ~ i);
                var slotSketch = newSketch(context, slotSketchId, {
                    "sketchPlane" : qCreatedBy(slotPlaneId, EntityType.FACE)
                });

                var slotCenter = hubRadius - slotDepth / 2;
                skRectangle(slotSketch, "slot", {
                    "firstCorner" : vector(slotCenter - slotDepth / 2, -slotWidth / 2),
                    "secondCorner" : vector(slotCenter + slotDepth / 2, slotWidth / 2)
                });

                skSolve(slotSketch);

                opExtrude(context, id + ("slotCut" ~ i), {
                    "entities" : qSketchRegion(slotSketchId),
                    "direction" : vector(0, 0, 1),
                    "endBound" : BoundingType.THROUGH_ALL,
                    "startBound" : BoundingType.THROUGH_ALL,
                    "operationType" : NewBodyOperationType.REMOVE
                });

                opDeleteBodies(context, id + ("cleanSlotPlane" ~ i), {
                    "entities" : qCreatedBy(slotPlaneId, EntityType.BODY)
                });
            }
        }
    });
