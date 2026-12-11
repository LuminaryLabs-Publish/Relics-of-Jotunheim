# R12 · World and traversal

**Direction:** keep the moving scene readable, with a genuine return trip on the alternate wilderness trail, not just a cinematic camera view. The authored levels, collision sources, procedural seed rules, first relic, and 25-tile residency cap remain in place.

| Kit | Focus check | Verified change |
| --- | --- | --- |
| Noise | Absolute patch joins and visible grid alignment of fine detail | Added an independently rotated noise domain for the new gravel component. It stays deterministic and smooth at signed 48 m boundaries without changing existing foliage and asset seeds. |
| Terrain | Grade leading onto the second river's approach and ground as neighboring tiles meet | Reduced high-frequency gravel amplitude and distributed the remaining detail between aligned and rotated samples. Measured 0.25 m grade increments across both second-band approaches. |
| Path | Recognition of the route split, including where branches touch again | Exposes primary/alternate separation using the actual centerlines. The streamer marks only genuinely independent branches with the cyan ridge cues, not duplicate posts at junctions; the primary keeps warm markers. |
| River | Agreement between the visible wet shore and the raised trail approach | The hydrology kit supplies the shared high-water edge used by wetness and the outside of the trail/bridge feather. The approaches remain dry; the bridge remains above the water. |
| World fields | Identity and geometry of crossings as their land and water stream independently | Resolves each route/river pair to a canonical crossing record with dry approaches and a deck center derived from the same fields used for land, water, and foot contact. Cache is bounded to 64 records. |
| World streamer | Frame concentration around travel and direction changes | Builds at most one new heavy patch per moving update at the active quality stages, but can fill more rapidly while idle or in explicit proof runs. The resident cap is unchanged. |
| Stream policy | First available tile while approaching a signed border and immediately after a reversal | Reprioritizes the adjacent forward edge instead of accidentally ordering a distant diagonal ahead of it. Retains the existing resident set envelope. |
| Road Home | Return cue on an actual alternate crossing, not an implicit fallback to the primary road | Reacquires the nearer branch on the same bank and uses downstream crossing records; preserves the existing first-crossing API and early review profiles. |
| Trail signs | Board placement and orientation on dry approaches along each branch | Keeps two-sided boards, draws them out of the river, and estimates directional orientation over a wider centerline sample; alternate boards identify the ridge trail. |

The deterministic fixture for seed **90230** identifies the alternate second-band crossing at **(6.73, −303.18)**, with dry approaches near **−299.68** and **−306.68**. The native route harness goes from camp to the relic, then through the authored seam on real keyboard inputs. It takes the alternate fork at the junction, crosses both ways, and resets after reentering the authored area. Capture mode is used for isolated rendered proof frames, not to advance the player or as a live frame-rate benchmark.

Evidence: `artifacts/r12-world/kit-tests.txt` and `scripts/verify-r12-route.mjs`. Native browser receipts, when produced, are `artifacts/r12-world/route-0.json` (original) and `route-1.json` (alternate).

## Observed receipts

- **24/24 focused tests:** existing field, stream, noise, and navigation suites plus four new R12 checks.
- **Original Chromium route:** wall-clock, real keyboard commands in production capture mode. Claimed the first relic, crossed the first river and then crossed back at z = −155.807, walked into the authored area at z = −90.982, and pressed the normal restart control. Reset put the fighter at (0, 0, 0) with the relic retained. No runtime errors.
- **Alternate fixed-step motion:** crossed the actual second river on both outbound and inbound grade profiles without warps, returned to authored terrain, and reset. Seed 90230 took 8,618 native locomotion steps, 138 ticks on the target deck, with largest planar step 0.094 m. This fixture imports the pinned engine's locomotion and world-contact logic and game surface/pace functions; it stubs motion event publication and does not measure GPU or browser frame rate.
- **Alternate assembled rendering:** inspected the fork and second-river images in `alternate-fork.png` and `alternate-second-river.png`. The timber deck crosses open water, the cyan ridge route differentiates from amber primary markers, and bank signs face the approaches. These camera-positioned frames confirm rendering, not route completion or frame rate.
- **Alternate wall-clock browser trial:** actual keyboard travel reached z = −275.119 on the intended branch. The harness deadline expired before the second river; there was no evidence of a traversal stop. The continuous fixed-step motion proof covers the rest independently.
