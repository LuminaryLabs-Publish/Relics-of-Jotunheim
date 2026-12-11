# R21 · Mountain and hills candidates

The user asked to start with mountains and hills. Candidate-only: use the existing game URL with `landforms=3` to try both together. Default remains unchanged; no published or whole-game approval.

## Semantic construction
- Mountain → ridge/summit framework → foothill apron → branching erosion and scree → directional bedding and lee snow.
- Hill presentation → same reachable terrain height → world-space slope/aspect → exposed scree versus sheltered growth → frost and continuous tint.
- World-stream hill change is material-only. It does not author a new ground field, widen routes, move props, or change contact, water height or bridge surfaces. It is intentionally not a claim that the land now has new traversable hill geometry.
- Mountain X/Z, buried skirt, indices, 2,240/640 triangle budgets, and the original peak cap are unchanged. Vertical ridge details live inside that envelope.

## Review
The local `KIT-RENDER-GATE.md`, R7 factory guide, and existing R7 and R9 spine records informed this work. External Guide 200 was not used by this lane.

Each two-kit preview has a single asset solo image; five matched viewing angles; a side-by-side baseline plus three cumulative attempts; and a 100-recipe native WebGL thumbnail grid. Mountain grid varies erosion, snow, octave layers and both LODs. Hills vary seed and use the same final finish, not a fake control sweep. The isolated hill stage rescales meters to a comparable viewing extent, so its exaggerated camera presentation is not an in-game distance or a second map. Each A/B turntable has 3 seconds baseline and 3 seconds candidate; all 48 frames per clip are engine-rendered and no clip is sped-up player footage. Exact GLB reimport for two mountain LOD examples and one hill presentation patch matched binary position/normal/color/index data. No Blender operation was used.

The final mountain iteration reads better than baseline in isolation: more continuous ridge-to-apron transitions, less uniform snow and clearer exposed slate. Some steep walls and the circular-looking lower perimeter still read stylized. Hill frost adds visual warmth/contrast at weather boundaries; the relief itself remains the same. Keep the original until matched in-game visibility and traversal validate any promotion.

Artifacts under `artifacts/r21-landforms/`; see `render-evidence.json`, `checked-tests.log`, `reimport.json` and any in-game matched check receipts. Rock, water, river, path and placement were not changed or reviewed in this lane after mountains and hills took priority.

### Optional buried-edge check
Front/side/rear comparison exposed a continuous raised collar. The third-pass check therefore keeps the original third iteration and separately exposes `landforms=3&landformEdge=anchored`: lower the closed rim into terrain, flatten vertical relief into a directional foothill, and color dark exposed stone above warmer toe material. The isolated grounded A/B demonstrates the collar no longer sits above the plane. An isolated stand-alone full mesh still has a thin closed perimeter; this is not a welded real-world terrain join. Five candidate/regression tests include 100 seeded recipes at both levels for the alternate. Treat the alternate as unapproved pending the assembled visual/traversal gate.

The first assembled check used the shared candidate build and was blocked at startup by `RangeError: Anatomy spacing must be 0.014–0.04` in the new crowd templates, before the review camera existed. The art-only browser and GLB results are independent of that game bootstrap.
