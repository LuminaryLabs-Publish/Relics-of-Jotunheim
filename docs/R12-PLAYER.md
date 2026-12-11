# R12 player and arena systems

The pass keeps NexusEngine as the single authority for locomotion and contact.
The browser still supports the default articulated fighter and the authored GLB
editions; neither model owns gameplay state.

| Focus check | Change | Evidence |
| --- | --- | --- |
| Identical commands at steady and uneven presentation times | Use simulation time for attack/contact cooldowns and rival movement. Losing focus drops fractional work and input, without resetting the simulation clock. Restart still resets the full combat state. | `r12-player.test.mjs`: identical attack ticks and health outcomes at even/uneven cadence; focus release and restart verified separately. |
| Downhill bridge approach and true drop | Resolve the destination floor through native World Contact, rather than clamping to the old floor first. A conservative step-down envelope preserves grounded state on moderate ramps, without suppressing jumps or real falls. | 100 grounded sprint ticks on a 0.34 rise-per-meter synthetic ramp; jump remains airborne; 2 m ledge remains a fall. These are native engine fixtures, not a claim about the alternate-region replay. |
| Tight camera clearance | Probe two terrain edges behind the shoulder plus the existing central mesh ray. Let an obstruction pull the camera inside the minimum user zoom while retaining a near-body limit and eased outward recovery. Terrain probe uses the continuous world heightfield. | Focused lateral embankment test and existing shoulder/zoom regression suite. Mesh obstacles still depend on the existing collision mesh list. |
| Feet slide or sink on a bank | Align stance travel to the actor’s forward direction, use a bounded planted-foot anchor, and sample per-foot ground height with pose-only native IK. Ease out anchors on pivots and swing. | Stance and rig fixture checks; differential ankle height on an artificial side slope. Imported GLB clips remain unchanged. |
| Combat feedback appears ahead of the animation | Expose the controller’s authoritative phase to the articulated body; wind up, reach forward at the active contact tick, and recover with a smoothed pose instead of a static raised arm. | The uneven-frame test checks that an extended procedural strike and damage land in the same active phase; browser run exercises actual combat. |
| Relic/restart and authored fallback | Keep the arena control scheme and authored loading paths. Use the keyboard-only browser test to defeat, claim and restart. Load Pass 32 separately via its public URL mode. | `scripts/verify-r12-arena.mjs` and `artifacts/r12-player/arena-browser.json`; `scripts/verify-r12-imported.mjs` for the imported gate. |

The browser proof uses a frozen production bundle with native Chromium WebGL on
software graphics. It proves gameplay and asset loading, not target-device FPS,
headset operation, or identical animations between the authored and procedural
fighters.

In a 60 Hz synthetic straight walk at 3.1 m/s, mean world-space travel per low
stance sample fell from 7.17/7.14 cm (left/right) to 3.34/3.84 cm. The sample
requires adjacent ankle samples below 12 cm; populations differ because the
pose also changed. See `scripts/measure-r12-stance.mjs` and its JSON receipt.

The wall-clock Chromium trial approached the rival with W+A, then waited for
each real combat phase before its next keyboard press. It reached victory after
five strikes. Its optional screenshot timed out on shared software graphics; no
relic/restart claim is made from that trial. The separate run with
`ROJ_ARENA_CLOCK=1` advances browser time in 100 ms increments and still uses
the same real keyboard controls and production game bundle. That mode is
deterministic enough for gameplay checks, not a live cadence benchmark.

The stepped arena passed five strikes, E relic acquisition, and R restart with full health and stamina. The original combined run timed out on the optional follow-on import navigation; it is retained as `arena-stepped-full.json`.

The independent unclocked Pass 32 browser check passed: the GLB returned HTTP 200, the player exposed all 16 clips with head tracking, and no runtime errors were observed. See `fighter-import.json`.
