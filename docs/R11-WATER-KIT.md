# R11 · River surface kit
The river shader should add motion and material depth without changing the solid world. It evaluates analytic wave bands from absolute world XZ and continuously wrapped band phases. It keeps standard lit shading, shadow reception, and an opaque depth contribution, so it works with the same depth capture as opaque terrain. This is stylized opaque water, not screen-space reflection, transmitted scenery, or surface displacement.

| Pass | River change | What to look for |
| --- | --- | --- |
| 01 | One directional swell evaluated in world space | Matching phase across two signed chunks without adjusting their transforms or river mesh |
| 02 | Cross-ripple, shallow-to-deep color, and depth-based damping | Darker flowing channel with muted waves at the banks |
| 03 | Third wave band, bounded analytic normals, and depth-dependent roughness | Highlights that move with the lit water instead of translating a flat texture |
| 04 | Fourth ripple band with screen-derivative fade | Coarse waves persist at distance without thin patterns strobing |
| 05 | Restrained near-shore riffle accents and optional fifth band | Extra motion at river edges; fifth band only at high, balanced remains four, low stays two |

## Wiring and physical contract
Use a single `createR11WaterKit({pass, quality, depthAttribute:true})` per streamed scene, assign its material to each patch's water mesh, and tick it per scene frame in seconds. Supply one float `riverDepth` per vertex, in meters, computed from the authoritative water surface and bed; edge interpolation must agree between neighbors. Without this attribute, configure `depthAttribute:false` for a uniform-depth fallback. The default XZ current travels toward negative X. No separate per-patch time clock, displacement, bridge changes, wet-mask changes, or contact/collision changes are needed. The analytical pseudo-height never leaves the shader/reference consumer; it stays below 5.2 cm, and the perturbation slope is limited to 0.19.

## Evidence and replay
`node --test tests/r11-water.test.mjs` exercises four suites including 100 world/phase samples (dry banks, physical invariants, slope bound and footprint attenuation). With sandbox Vite on port 4761, run `CHROMIUM_PATH=/path/to/chromium node scripts/verify-r11-water.mjs`. All fifteen pass/quality combinations compile and animate in Chromium WebGL (software rendering) in an isolated signed-world fixture. Compare the pair of separately translated patches to an equivalent uncut mesh with the same depth and shader: zero changed channels at the fixture's 2-code-value threshold. The screenshot is a deliberately simple kit fixture; use game replay for natural banks, lighting, bridge clearance, and streaming transitions.
