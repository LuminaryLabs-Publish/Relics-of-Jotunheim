# R21: The living hearth

The release candidate adds a living northern town, authored relic controls and character hair variation. Baseline terrain and lighting remain available. Candidate visual presets are not promoted by a technical pass alone.

## Check the work
- Fresh title: four reusable modeled relic tokens, each spaced from its accessible text control. The title is original vector lettering with no network font. Begin watches the opening, Continue skips it, Character Creator returns without dropping play, and Arena is still separate.
- Town: 250 seeded residents including four featured characters, 750 scheduled home/work/meeting places, ten possible reaction states, distinct apparel and preferences. Near leads use the articulated rig; the 246 ambient villagers use continuously animated instanced meshes. The city placements reserve the heroic starting corridors; work/social anchors are independent positions and are not 250 separate houses.
- Hair: hairstyle, seed and density/length/curl/part controls are composable; character has an authored hairline with fitted scalp, guide curves and grouped strand geometry. Export hero/crowd variants separately from body skin. The paired native reference retains the prior fixed fixture.
- Visual candidates: `?landforms=3&landformEdge=anchored` enables the tapered mountain edge and hill finish. `?lighting=3` enables the candidate sky/weather/volume. They are deliberately opt-in. Direct validation and matched video describe what changed, not a blanket realism or performance claim.

## Guides applied
[GUIDE-200: Agent Spines](https://docs.google.com/document/d/1wjwOAoJr3D4LvEdteFACqwXM9uYOdIERYzEq9q4vGUU/edit): keep useful decisions, dependencies and evidence distinguishable; leave old history intact.
[GUIDE-019: Recursive Contextual Decomposition](https://docs.google.com/document/d/1XUD-PBFQByp6Ly7CS0ZW3us615YDM8KR-o9IvD_oFF8/edit): scope at the meaningful interface, including what must be preserved and testable outputs.
[GUIDE-042: Factory Development](https://docs.google.com/document/d/1VEBt2ntZa9q6TZoehL1htFGjOQmONyJ6ouoJWZScVrg/edit): replay exact seed and material recipes, assemble from validated children, review artifact and native scene separately.
[GUIDE-140: Production Passes](https://docs.google.com/document/d/1KDszvxW5Ib9Ju61cdTzWknR2yL2sUD_YP1h12J0ol70/edit): prioritize one whole playable outcome, compare matched candidates, record what improved and what remains held.

## Active work
Candidate landforms, vegetation, and atmosphere each have isolated images and matched native motion footage. Source-only acceptance is not whole-game acceptance. The first ten-minute diagnostic playtest is the R20.1 baseline evaluation, not a target hardware performance benchmark or proof of the later 250-person build. Keep phase/kit findings separately attributable.

## CI compatibility receipt

GitHub Actions used Node 22.23.5. Its V8 matrix and trigonometric doubles differed from Node 24.24.0 by at most 1.1102230246251565e-16 across the 106 reference poses. Mesh attribute and index bytes matched exactly. The test still checks the original R15 raw fingerprints on their reference runtime, exact equality between default and zero on either runtime, and the same portable fingerprints on both. The deployment workflow YAML remains untouched.
