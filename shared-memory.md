# Team Knowledge Base

Accumulated knowledge from all Appa sessions. This file is automatically updated after each session and loaded into every new session so the team builds on each other's work.

---

## Hub Reference Dimensions

**Stock KidWind Hub (yellow two-piece):**
- Overall diameter: ~63.5mm (2.5")
- Height (assembled): ~31.75mm (1.25")
- Shaft bore: 2mm (press-fit onto generator shaft)
- Dowel holes: 12x, 1/4" (6.35mm) diameter, 30° apart
- Mechanism: front knob twists to clamp dowels

**Our custom hub (3D printed, integrated with blades):**
- Shaft bore: 2mm (must match KidWind generator)
- Hub diameter/height: set per design (Caleb's latest: 30mm dia × 25mm height)
- No dowel holes — blades are printed as part of the hub body (full-print) or slotted in (hybrid)
- The `generate_blade` tool creates the hub + blades as one piece in OnShape

**KidWind Gear Set (if using gears):**
- Hex driveshaft: 9/64" hex, 8" long
- Pinion (8-tooth): press-fits onto 2mm generator shaft
- Larger gears (16/32/64-tooth): use hex locks on driveshaft
- Hub Quick Connect attaches hub to opposite end of hex driveshaft

**Critical for print day:** The shaft bore in the CAD model is 2mm. Test-fit on the generator shaft immediately after printing — if too tight, ream with a 2mm drill bit. If too loose, wrap shaft with tape.

## 2026-03-31 — Coach McLeod

**Open threads**:
- Emailed Megan and Zella at KidWind asking for the 2026 executive summary templates (were supposed to be shared in March, still missing as of 3/31)
- Task added to board to track KidWind's response on the templates

## 2026-04-07 — Maurice

**Discoveries**: Session was primarily quiz-building, not new learning. Maurice demonstrated solid grasp of fundamentals (renewable vs non-renewable definitions, geothermal source, fossil fuel formation) while co-authoring Blooket questions.
**Design decisions**: None — session was study-tool focused, not design focused.
**Open threads**:
- 23 Blooket questions saved to `blooket.json`; Karl needs to import them into the KidWind Blooket account
- Maurice wanted to continue to 50 questions — session covered renewable energy, non-renewable/fossil fuels, wind energy basics, and turbine design concepts (angle of attack, TSR, solidity, Betz limit)
- Maurice asked about "multiple right answers" format — not supported by Blooket, so tutor used "which is TRUE" phrasing instead

## 2026-04-15 — Caleb (deepest design session to date)

**Discoveries**:
- Standardized all 3D-printed designs on NACA4412 airfoil (4% camber at 40% chord, 12% thickness)
- Saved 14 blade design variants to `designs.json` covering pitch (10/15/20°), tip taper (15/25 mm), twist (0/5/10°), length (305/380 mm), material (PLA / balsa)
- Caleb internalized: 3-blade balance argument, blade taper logic, lift-vs-drag tradeoff, experimental design (one variable at a time)
- Sketched two-stage gear concept (8→128→8→64 = 256:1) but recognized it would likely stall the rotor

**Gaps from this session that competition prep needs to close**:
- Tip-speed ratio (λ = ωR / V) was not introduced. For 3-blade rotors target is λ = 6–8. This is the missing concept that connects blade RPM to gear ratio choice.
- Generator load curve (where the KidWind gen's efficiency peaks vs. RPM) — never discussed. Empirical gear sweep on May 17 will substitute for analytical knowledge of the curve.
- KidWind gear module ("probably M1") never verified.
- Tail board lever-arm mechanics half-introduced via seesaw analogy, never closed.

## 2026-04-27 — Appa whitelisted at DCPS for kid use

McLeod confirmed DCPS IT cleared the Appa hostname/firewall block. Kids can now log in to Appa from school computers during class or after-school practice — previously they could only use it from home. **Implication:** in-school 20-minute prep sessions are now viable (per-kid journaling after instant-challenge practice, design-decision walk-throughs, judge Q&A drilling against the bank). Task #18 marked done; new task #49 added to schedule weekly in-school Appa time.

## 2026-04-27 — Karl (competition prep build-out)

**Three prep artifacts created** in `references/competition-prep/`:

1. **`may-17-test-protocol.md`** — practice-window plan: bring 4–6 candidate blade sets, run a pitch sweep + twist + taper + length + gearbox sweep in 4 hours, lock final config with a 3-trial confirmation round. Roles defined (Pilot/Recorder/Strategist/Photographer/Floater). Stop conditions, decision rules, run-sheet template included.

2. **`presentation-and-qa-bank.md`** — design-interview plan: 7-beat opener, sub-topic ownership by student, judge Q&A bank organized by rubric category (Blades 15 / Drivetrain 15 / Generator 10 / Innovation 10 / Independence 10 / Appearance 10 / Document 10 / Depth 10 / Delivery 10), pre-filled Wind Project Profile Form (Advanced), drills.

3. **`instant-challenge-practice-bank.md`** — 10 practice instant challenges (3 KidWind-documented, 7 original) + a 3-week practice schedule from Apr 28 → May 16.

**Tutor prompt updates**: added competition-prep mode pushing kids toward justifying choices with data, drilling honest "we didn't test that" answers, balancing speak time among students, and connecting concepts back to rubric points. Added λ, generator load curve, and tail mechanics as proactive teaching topics.

**Hard numbers locked in (cite these instead of guessing)**:
- Tunnel 48" x 48"; wind 3.5–5 m/s
- KidWind gen, 30-ohm load, DC, under 30V/1A
- Run 30–60 sec; up to 5 trials; best counts
- 2-min setup window per team
- Reynolds at our scale ~50,000
- Target λ for 3-blade ~6–8 → target rotor RPM ~1,500–2,000 at our R and V
- Gear set: 8 / 16 / 32 / 64 tooth + 9/64" hex driveshaft + 2 mm gen shaft

**Judging rubric** (extracted from `references/competition/KWJudgingForm_WindTurbineJudging-1.pdf`): 9 categories, 100 pts total. 30 pts for blades+drivetrain combined; 30 pts for documentation+clarity+delivery; 10 pts for independence ("Do you feel students did this work themselves?"). The presentation/independence/clarity weighting means soft scores dominate.
