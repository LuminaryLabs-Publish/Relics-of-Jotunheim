# R14 · Long wilderness routes

R14 keeps the authored lands, original gate, existing runes, surveys, and early routes. At long distance the generator now produces distinct terrain districts, less repetitive branching, and actual trail waystones, while continuing to sample the same absolute terrain for player contact and rendering. It is not one giant terrain mesh, a sequence of disconnected showcase cards, or six reskinned maps.

## Incremental world passes

1. **Geography.** Six district profiles, seeded order, broad crest/elevation variation and soft borders. Old fields remain exact through the R12 proof horizon (verified through z = −448 m); the far changes fade in quintically. Rivers retain their authoritative band/bed model. Deep approaches get a broader smooth protective feather.
2. **Trails.** The primary track gently drifts across districts; alternate branches now have different interval lengths, width, side, and continuous gradient at each rejoin. No new physical barrier is introduced. Centerline anchors and water stay absolute, so sampled surfaces don't move with the camera.
3. **Routing.** Each seed resolves regular dry waystones outside gameplay clearance areas. Both directions use the same coordinates and stable semantic IDs. The distance readout is longitudinal travel from camp (not odometer distance), plus distance/rejoin context for waystones. Existing H home cues remain and work beyond the mounted near-camp signs. Only a finite lookup is retained in memory.
4. **Assembled landmarks.** Waystones are visible fitted multi-part assemblies: irregular closed rock plinth and shaft, inset accent, and fitted beacon. No default primitives are used for the new structure. They belong to exactly one patch; geology and tint cross patch boundaries continuously because they sample absolute district weights. District plant-density changes extend to the streamed hills.
5. **Bounded runtime and verification.** Move-aware ordering still puts the adjacent patch first; queue refreshes only on meaningful heading/distance changes instead of repeated tiny input deltas. A maximum of one moving heavy patch build per update, 25 resident patches, and bounded warm and waystone caches remain. Low-tier streamed spruce uses the same stationary card atlas as authored thickets when available, with a geometry fallback and no card shadows.

## Proof

- `artifacts/r14-world/geographic-matrix.json`: six canonical seeds checked at 0.5 m intervals through z = −4,550 m, including the old authored seam, reachable dry approach points, actual bridge decks, at least five distinct districts per region, and 32 deterministic main crossings per seed. This is a field walkability audit, not a browser claim.
- `artifacts/r14-world/kit-tests.txt`: 18 focused R9, R12, R13, and R14 checks including all five stage gates, old route equality, signed deterministic fork/ground seams, geometry unload/reload, waystone bounds, and actual 25-slot tile retention.
- `scripts/check-r14-long-travel.mjs`: true pinned Nexus locomotion/contact logic with actual authored and streamed surfaces and plant movement pace. Outbound beyond +4.3 km distance with no warps, bridge checks en route, and a turn back at the end. Host telemetry alone is stubbed. This is gameplay-math evidence rather than GPU/frame-time or an uninterrupted mouse/keyboard playthrough.
- `scripts/verify-r14-deep-waystones.mjs`: actual Chromium production capture of distant waystones and resident world statistics. Camera proof shows the renderer can reach the distant patches; it is not substituted for the locomotion fixture.

This uses finite loaded sets and repeatable absolute coordinates, but does not certify endless human playability or the hardware performance of all distant configurations.

Final motion results: all six passed; actual accumulated outbound distances were **4.465 to 4.476 km** per region, crossing **33 distinct drainage bands** apiece. Largest planar step stayed **0.188 m** at 30 Hz; each run reversed at −4,300 m and continued to −4,198 m. Region 1 intentionally followed the alternate route segment and crossed raised alternate decks. The two production Chromium viewpoints lit and drew one fitted waystone each at **4.58 km (Hymir’s Hall)** and **3.79 km (Serpent Coast)**, both with 25 resident patches and no errors. See `deep-render.json`, `waystone-0.png`, and `waystone-4.png`.
