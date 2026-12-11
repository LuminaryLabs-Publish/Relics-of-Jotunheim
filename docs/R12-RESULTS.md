# R12 · Clear Paths, Steadier Motion

**Whole-game direction:** make routes and contacts easier to read in motion and lower the cost of the busiest forest views. Keep the existing chapter content, placements, ability to claim relics, arena controls, fighter loading order, and Pages workflow. The two wilderness crossings are acceptance routes, not the only areas changed.

## Launch

Run `node serve-preview.mjs` in the extracted folder. It serves the included build and prints the Hymir’s Hall URL. For the alternate route, use `http://127.0.0.1:4173/?expedition=1` (Giant Highlands). Press **H** to request camp guidance. Try `&volume=low` to keep the shafts at a lower shading cost. For the arena, open the same address without the expedition query; `?fighter=pass32` explicitly selects the earlier imported fighter.

## Kit passes

- [World and traversal](R12-WORLD-TRAVERSAL.md): continuous gravel and grades, primary/alternate route differentiation, dry approaches, one crossing identity across land/water/navigation, forward patch priority, readable return signs.
- [Environment assets](R12-ENVIRONMENT-ASSETS.md): route-edge grass taper, independent plant variation without duplicate middle/far geometry batches, coherent hero spruce LOD skeletons, sealed branch collars, filtered bark and needles, and anchors preserved across landmark improvements.
- [Player and arena](R12-PLAYER.md): fixed-clock rival approach and combat, near camera clearance, downhill contact and procedural stance anchoring. Compaction of the canvas resolution is optional via low tier rather than dropping route cues.
- Lighting and water: separate near-shaft filtering from true geometry clearance. The diagonal streak comes from an authored solid instanced rock intersecting the moving camera’s foreground, not a defect in the sky texture. The camera now queries authored solid bounds for ordinary collision and clears them smoothly in the R12 cinematic capture. Solid props remain visible and in the same positions. Distant ripples taper smoothly, with coherent world-space phase at the river seam. See `artifacts/r12-lighting/` for reproduction and validation.

## Measurement boundaries

The forest comparison uses matching world poses and graphic settings. Submitted draw calls and triangles are counters, not measured device FPS. Browser frame timings here are on software Chromium; they do not certify performance on a Mac, Windows GPU, console or headset. Keyboard capture mode drives normal input and world/contact logic continuously, with explicit rendered checkpoint images. It is not a live input-to-photon benchmark. The reel uses actual engine-rendered frames at fixed intervals, no motion interpolation and no text overlay.

The sandbox build has not been published, and the GitHub workflow files are unchanged.

## Recorded results

- 236 automated tests passed; all six expedition regions rendered in Chromium with no recorded runtime or WebGL errors.
- The original route was walked with normal keyboard input, across the first bridge both ways and back to the authored area. Restart returned to camp with the relic retained.
- The Giant Highlands alternate route was completed end to end in the pinned engine fixture: 8,618 continuous 60 Hz contact/movement steps, 138 on-bridge samples, outbound and inbound across the second river. The browser route uses the same terrain and player systems.
- Five keyboard strikes won the arena under wall-clock browser play. A separate controlled-clock keyboard run verified victory, relic pickup and clean health/stamina restart. The Pass 32 imported fighter loaded all 16 clips with tracked head movement in an unclocked run.
- The same stationary Hall view dropped from 341 to 260 submitted draws with unchanged active foliage tier counts. At the moving matched forest view, 324 → 242 draws and 1,584,188 → 1,552,970 submitted triangles. The matching river view dropped from 300 to 262 draws. All are measurement points, not universal totals.
- On software Chromium, eight warmed synchronous render/readback samples in the balanced forest view showed a 334.2 ms → 312.1 ms median, and 381.1 ms → 346.1 ms p95. The browser route proof overlapped part of that profiling, so treat these small-sample timing figures as a smoke check rather than a controlled target benchmark. Draw and triangle counters do not depend on scheduling contention.
- The 60-second 480×288 H.264 reel decoded cleanly at 24 fps with 1,440 separately rendered engine source frames. No motion interpolation, frame duplication, or editorial text overlays were used. These are offline rendered frames, not a claim of live 24 fps.
- The staged camera turn-back moved through a patch seam and foliage LOD boundaries. After initial warm-up, it created six patches, triggered 15 foliage rebuilds, and recorded 815 actual page rewrites. These are deltas of monotonic counters, not a sum of repeated last-rebuild snapshots. This still identifies batching and upload churn as a follow-up on a real GPU.
- The final packed runtime's alternate browser proof also passed: real keyboard input from camp along the ridge branch across the second river, back to the authored camp area, and restart with the relic retained. The browser test advanced the clock in 100 ms increments to limit GPU scheduling effects; there were no teleports, no state injection, and no runtime errors. The 25-patch cap held. See `artifacts/r12/alternate-stepped.json`.
