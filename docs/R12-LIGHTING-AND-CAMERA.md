# R12 · Readable optics and solid-prop camera clearance

## Diagnosis

The two diagonal streaks in the first R11 moving shot are not shader noise or motion interpolation. They reproduce on the exact 576×344 camera pose at source sample 20 in a clean checkout of `efda8bd`. A ray through the upper-right streak hit instance 0 of an authored expedition rock (`Expedition rock PBR` on instanced icosahedron-derived geometry) about 0.76–0.80 m from the eye. Three diagnostic ablations used the same fixed pose: with only procedural sky disabled, with the volume disabled, and with only the authored instanced rock geometry temporarily disabled. Only the rock ablation removes both streaks; those ablations were diagnostic and are not in the shipping render.

The revised camera indexes bounds from the actual static solid props, including parent and individual instance transforms. Its normal view ray accounts for those solids along with terrain/bridges. The scripted lens clears nearby solids smoothly using the original requested XZ path and look target. The rock stays in the scene and continues to contribute its regular shadows. This is a camera clearance fix, not a sky shader masking fix.

## Kit changes

| Focus check | R12 change |
| --- | --- |
| Sky coverage under camera/FOV movement | Two-triangle background with camera-ray reconstruction takes the place of the finite 204 m, 1,224-triangle sphere. On-screen cloud motion no longer wraps at the old 1,200 s clock boundary. |
| Distant route readability in six atmospheric recipes | Reduced the veil and extended the near-clear zone with region-specific values rather than grading every surface darker. |
| Moving between daylight and canopy | Volume samples use a consistent midpoint in R12; earlier review steps retain their prior dither. Remove periodic time wraps that could reset drifting clusters. |
| Low and balanced on the same view | Low caps the integral at nine samples and .28 of render dimensions, stops at 104 m, and skips the second aerosol octave and contact taps while retaining cloud-shaped shafts. |
| River seams and distant animated highlights | Filter fine waves earlier when the pixel footprint grows. Boost near-bank riffles and fade that added contrast by distance. Geometry, shore collision, and wave phase remain world-space, not patch-dependent. |

Run `node --test tests/r12-optics.test.mjs tests/r12-camera-props.test.mjs tests/r11-water.test.mjs tests/r9-atmosphere.test.mjs` and `CHROMIUM=/path/to/chromium BASE_URL=http://127.0.0.1:43229/ node scripts/verify-r12-optics.mjs` against the built sandbox. Raw artifact frames and diagnostic ray records are in `artifacts/r12-lighting/`. Render budgets are pixel-step estimates, not hardware frame-rate measurements.

## Verification record

- Tests: 11 of 11 camera, optics, atmospheric integration, and water checks.
- Browser: the production bundle rendered five positions from the original moving shot (10, 16, 20, 24, 28), two water times, and the matched low-quality shot, with no runtime or WebGL errors. Review the exact before and after `r11-exact-defect.png` → `old-camera-cleared-20.png`. The foreground rock still appears normally in `old-camera-cleared-10.png`.
- At 576×344, the matched balanced fog pass used 772,160 potential pixel-steps; low used 141,426 (81.7% fewer). Both modes used sun shadows and the same cloud field, while low also disabled secondary aerosol noise and contact taps. Early exit and shader complexity affect actual cost. Per-capture timings in the JSON include variable patch residency and first-use shader work; do not compare them as a benchmark.
- The signed-patch water fixture rendered 15 pass×quality combinations, changed when time advanced and matched the continuous water surface exactly at its test threshold (`seamDifference: 0`).
