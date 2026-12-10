# R11 · Light over the Wilds

Five cumulative passes, each reviewed at the same forest camera pose (`?r11Pass=1..5`). Launch the default Pass 05 with `node serve-preview.mjs`, then open the URL printed in the terminal. Node serves the already-built game; no package install is needed to play. The source and dependency lockfile are included for rebuilds.

| Pass | Visual and procedural outcome |
| --- | --- |
| 01 | Directional sky foundation, baseline light integration, shared forest batches and terrain lattice. |
| 02 | Directional cloud shape and stronger occlusion, tighter foliage pages, split-patch water continuity. |
| 03 | Depth-aware shading, three distance-selected foliage tiers, analytical water normals and warm terrain reuse. |
| 04 | Stable contact shadows, colored cloud openings, foliage tier deadband and filtered distant riffles; movement-aware patch build order. |
| 05 | Shared sky/cloud-shadow field drives crepuscular shafts. Seeded foliage varies in canopy mass, scale, lean and tint. Water, landmark shape and material variation are assembled with streamed terrain. |

**Verified:** 216 automated checks, a successful production build and zero errors in the recorded browser scene checks. Keyboard play picked up a relic, crossed the authored boundary and bridge, crossed back, and reset cleanly with the relic retained. The camera streamed beyond -400 m on a different seed; this is not a keyboard clear of the alternate fork. The patch cap is 25; the keyboard route peaked at 21. All 10,272 forest placements and 300 landmark anchors are preserved. The visual review contains 100 seeds each for spruce, shrub, rock, totem and mountain, plus comparison views.

**Performance boundary:** At the matched forest view, submitted triangles fell from 1,834,958 to 1,654,816, while draws rose from 193 to 341. This does not certify frame rate. Water ripples and waves change shading, not the physical water surface. The reel shows runtime imagery with motion smoothing, no added text, and no benchmark claims.

Next: play the alternate fork and second river on keyboard, then profile the busiest draw buckets on target hardware.

The 60-second reel was rendered from 160 source frames (2.67 fps) on software WebGL, then interpolated to 24 fps. Interpolation cannot recover all of the missing motion. The recording is not a live-play frame-rate measurement. A transient diagonal artifact in the first moving sky shot is also present in the raw capture, so it is a renderer follow-up rather than an encoding artifact.
