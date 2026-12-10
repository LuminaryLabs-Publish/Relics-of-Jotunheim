# Relics of Jotunheim | Young Spruce Kit R5
For the subsequent noise pass and per-kit review standard, see [Procedural kit render gate](docs/KIT-RENDER-GATE.md). The counts below are from R5.

The goal was a more believable spruce that can ship in the existing game, not another foliage type. The silhouette follows the upright leader and tiered, often pendulous branching described by [Ohio DNR](https://ohiodnr.gov/discover-and-learn/plants-trees/needle-like-leaves/norway-spruce-picea-abies) and [Virginia Tech](https://ext.vt.edu/content/pubs_ext_vt_edu/en/HORT/HORT-20/HORT-20.html). [Purdue Arboretum](https://www.arboretum.purdue.edu/explorer/plants/469/) was a reference for conical form and needle structure.

| Pass | Review and decision |
| --- | --- |
| 01 · Trunk | The trunk needed a continuous taper and planted footing. Establish both before building the crown. |
| 02 · Branch tiers | Even rings read as stacked shelves. Offset branch directions and radial spacing. |
| 03 · Stem shape | Straight branches missed the characteristic droop. Curve the stems and raise the outer tips. |
| 04 · Needle sprays | Bare stems made the tree look dormant. Use crossed geometric needles grouped along shoots. |
| 05 · Crown gaps | A solid silhouette hid the branches. Preserve visible openings between the sprays. |
| 06 · Needle age | One green flattened depth. Use darker older needles and lighter new growth at the tips. |
| 07 · Material response | Bark and needles lit too similarly. Separate rough, patterned bark from the needles’ subdued sheen. |
| 08 · Snow | Add selective accumulation on branch tops rather than tinting the whole tree white. |
| 09 · Wind | Pin the trunk base and increase bend toward tips. Check that the animation moves real rendered pixels and can be paused. |
| 10 · Crown and LOD | The review frame exposed thin rings and a sparse leader. Add lateral shoots and denser leader needles, damp gusts, and bake two mesh detail levels. |

**Open the build:** From the extracted folder, run `node serve-preview.mjs`. Open [the isolated pass gallery](http://127.0.0.1:4173/spruce-review.html?pass=10), [the bark and needle close-up](http://127.0.0.1:4173/spruce-review.html?pass=10&detail=1), or [the playable expedition](http://127.0.0.1:4173/?expedition=0). No dependency install is needed for the prebuilt version.

**Reuse the kit:** The procedural source is `src/spruce-kit.js`. Six static GLBs and their variant manifest are in `public/expedition/spruce/`. GLBs contain geometry, vertex colors, and standard PBR parameters. Custom bark grain and wind animation are supplied by the Relics runtime and are not baked into the GLBs.

**Evidence:** Three variants at 26,332–26,932 close triangles and 2,948–3,368 far triangles; all six GLBs passed reimport. Checked ground contact and swept canopy placement for all 36 trees across three regions. Chromium verified the ten gallery frames, gust movement and pause, and keyboard traversal in Hymir’s Hall with both LODs and loaded GLBs. All 174 automated tests passed. This does not certify performance on target devices, Unity import, or photorealism. See `artifacts/spruce/` for receipts and frames.
