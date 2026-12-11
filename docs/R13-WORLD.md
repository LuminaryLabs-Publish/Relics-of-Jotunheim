# R13 · Regional survey routes

R13 adds a different playable survey in each of the six expeditions. Each runs from camp to three seed-selected markers and back to camp. It is not an alternate presentation for the existing six runes: the objectives, completion, and local save keys are separate. Existing rune coordinates, deterministic wilderness fields, seeded plants and landmarks, and the 25-patch budget are unchanged.

| Region | Survey | Player actions |
| --- | --- | --- |
| Hymir’s Hall | Hearthwatch circuit | Register the hall cairn; stop for a timberline reading; register the wilderness watchpost. |
| Giant Highlands | Ridge survey | Stand still for the shoulder and ridge readings, with a tap marker between them. |
| Pursuit Pass | Pursuit signal chain | Register two signals and crouch to inspect a sheltered marker between them. |
| Broken Crossings | Crossing inspection | Hold to register two checkpoints; settle before reading the approach. |
| Serpent Coast | Tideglass survey | Settle for the first reading, use crouch to inspect the shelter mark, then hold to finish the tideglass reading. |
| Escape Ridge | Return signal relay | Crouch to inspect the rear lantern; make a quick checkpoint registration; stand still to read the final signal. |

Each active station has a physical marker; the HUD names the next destination, gives its distance or action, and reports progress. Completed stations survive reload; progressed saves never silently finish the return leg. E is only consumed in the new route’s grounded 2.4 m interaction zone and the generator ensures that zone cannot overlap an existing rune’s interaction zone. Holding E from too far away or while airborne does not advance the survey; walking away resets a held reading. Camp report completes the circuit only after all three registered stations.

## Composition and checks

- Terrain and route field are authoritative. Seed selects among dry, low-slope positions on the authored path, its seam connector, and the generated wilderness path. Sites reject nearby wet/raised-bridge edges, vertical discontinuity, existing rune overlap, obstruction by a rotated authored-prop footprint, and out-of-order placement. The module creates no navigation geometry or new physics surface.
- A single marker per survey is visible. The site design is a grounded cairn with an animated signal, sharing geometry and materials; no point lights, transparent effects, or streaming budget changes.
- Road Home now resolves actual route-specific crossings even further than the mounted approach boards. It consults the same bounded crossing registry used by the previous world pass.
- **10 focused checks passed** across R10/R12 route regression and R13 placement/progress checks. The R13 seed matrix is 16 seeds per expedition, 96 manifests total. Each was compatible with existing rune positions and repeated exactly.
- **Six complete physical circuits passed** under real pinned Nexus Engine locomotion and world-contact functions, with the current world surface and thicket pace. Outbound to all three stations and return to camp use continuous motion steps; the host event publisher is stubbed. This is not a browser, first-time human, or frame-rate claim.

Evidence: `artifacts/r13-world/survey-unit.txt`, `motion-tests.txt`, and `motion-[0-5].json`. The optional `scripts/verify-r13-world.mjs` exercises six assembled browser boots and real keyboard input on the Hymir’s Hall circuit using a static production build.

The integrated Chromium bundle also booted all six expeditions and exposed their correct survey state without runtime errors. See `artifacts/r13-world/browser-boot.json`.

Real-keys browser entry checks then navigated to the first marker in **all six expeditions**, correctly completed tap, steady, hold, and crouch interactions, and advanced to the second stage. `browser-entry-actions.json` records those first-action checks; it does not claim six full browser playthroughs. The tested first marker positions stayed byte-for-byte stable after the final authored-prop check.

The **whole Hall circuit also passed in production Chromium with actual WASD and E input**: first cairn at z −25.023, settled timberline witness at −64.462, and the wilderness watchpost at −117.466, then continuous walking back to camp (x −0.207, z −0.247), report, and reload still marked complete. No errors. Receipt: `artifacts/r13-world/browser-survey.json`. Capture mode kept frame scheduling separate from this input test; no FPS claim is made.
