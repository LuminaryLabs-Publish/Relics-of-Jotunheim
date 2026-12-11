# R12 · Environment asset focus checks

This lane changes the environment builders, not authored scene positions. The route and its collision rules are separate from this lane. A model improvement earns its place only if it helps the assembled route read or removes visible instability without creating a footprint or batching regression.

| Kit | Focus check | Change |
| --- | --- | --- |
| Ground surface | Trail edge had the same high-frequency grain perturbation as the center. | Bias the fringe with a slow field while protecting tread value; preserve its mask and blend. |
| Grass | Full-height clumps used the same scale beside the walkable trail as in the field. | Ease clump height from 42% to 100% over 1.35 m from the path edge; taper width less strongly and retain each anchor. Draw double-sided grass in one pass. |
| Placement | Four cardinal samples missed convex footing errors between them. | Probe a bounded contact ring with diagonals; test a synthetic off-axis bump and revalidate all stored ground assets. |
| Thicket placement | A linear slowdown changed slope at the route edge. | Ease the gain through the brush shoulder with zero slope at both ends; retain the escape floor and plant rows. |
| Thicket meshes | At a distance, sharply folded fans made small needle/leaf highlights. | Widen distant leaf coverage and flatten fold profiles while keeping triangle counts and the original radial bounds. |
| Foliage LOD and batching | Distant plants differed in canopy-form geometry, splitting the same recipe and LOD into many underfilled batches. | Keep exact near form meshes; share recipe meshes at middle/far levels and carry canopy width, height, lean, and tint in instance data. |
| Hero spruce | Near/far used random streams that diverged as soon as the number of fine features changed. | Give tier and branch skeletons independent seeded streams; the far tier takes a deterministic subset of the same near branches. Use visible height for runtime LOD transition and keep hysteresis. Existing exported GLBs are unchanged. |
| Spruce wood | The first collar ring handed off abruptly to the thinner branch. | Add a collar taper ring and keep manifold wound/shoot geometry at both tiers. |
| Spruce PBR | Fine bark normals stay active when smaller than a pixel; needles were relatively glossy. | Fade fine bark normal perturbation by projected footprint, bias grain mip selection, and increase needle roughness. |
| Rock | Basal shoulders looked too rounded on tilted terrain. | Shoulder the lowest section into a broader contact zone before normalization without moving model pivot or increasing bounds. |
| Totem | Distant lighting buried narrow glyph contrasts. | Widen tonal coverage at the distant tier without deepening grooves or changing collision. |
| Mountain | The same cross-peak bridge weight made the families meet in similar ways. | Use family-specific shoulder joins so a saddle remains open and a massif joins into a broad ridge. |
| Landmark variation | High-frequency strata perturbed edge profiles, reducing recognition between approaches. | Keep broad shape and lean, reduce small geometric perturbations by family, and retain material variation. Use size-aware rock/totem LOD transitions. |

## Proof

- Matched Hall scene instancing tests compare the old canopy-form bucketing with consolidated bucketing at identical poses. There are still 3,076 plants, the exact tier populations and triangle totals match at each pose, and batch counts go from **215 to 137**, **217 to 133**, and **218 to 135**. These are foliage batch allocations before frustum culling, not GPU timing or game frame rate.
- Tests exercise all **10,272** authored thicket placements. Rock, totem, and mountain coverage includes all **300** placed landmarks and their contact/radial envelopes; the broader test also checks all **400** placements.
- All **100** new hero spruce seeds retain one closed oriented wood manifold per LOD. Highest observed triangle counts: **35,282 near / 7,760 far**. Standalone leaf and bark filtering remains an in-game visual judgment, not a photorealism claim.
- This pass does not move anchors, re-export purchased or authored files, claim target-device FPS, or replace broader route/gameplay validation.

The static candidate rendered three actual game views in Chromium software WebGL with no runtime or shader errors. In the exact published R11 Hall comparison pose, total scene draws were **341 → 260** and submitted scene triangles **1,654,816 → 1,642,298**; same foliage tier counts **[153, 1,257, 1,666]** and **1,250,054** foliage triangles. See `artifacts/r12/environment/browser.json` and stills. The measured build was a cross-lane snapshot, so the matched scene change includes other changes; the controlled allocation test isolates foliage consolidation.
