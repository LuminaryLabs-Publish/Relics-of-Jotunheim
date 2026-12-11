# R16 Environment Foundry

The production review page is `r16-environment.html`. Pick a family and a seed index from **0–99**, or optionally type a **uint32 seed** directly. Each selection constructs the actual mesh assembly locally. Compare 9 displays the same family in nine independently framed viewports; Rotate changes all views consistently. **Export selected GLB** builds and downloads one chosen prefab without network activity or automatically duplicating thousands of files. The exporter does not apply review camera or stage framing to the saved model.

## Coverage

| Group | Families |
| --- | --- |
| Plants (7) | Hero spruce, authored pine, forest spruce, shrub, tundra fescue, ice sedge, bronze rush |
| Direct landmark factories (3) | Rock, totem, mountain |
| Placed prop families remaining after pine (7) | Boulder, standing stone, broken pillar, basalt, ice spire, rune stone, stone arch |
| Navigation and structures (9) | Trail marker, trail board, rune pedestal, survey cairn, waystone, bridge pier, bridge deck, ford plank, bridge rail |
| Arena and collectible objects (3) | Training dummy, relic, hunt trophy |
| Field-backed studies (2) | Terrain patch, river reach |

All eight prop kinds in the authored expedition manifest are covered (including seeded authored pine). Existing tree/grass/landmark/absolute-world factories produce the environments that already have a reusable generator. Composite props use individually fitted stable-origin geometry: rock factory solids, profiled forms, a seeded closed relic halo, and part recipes that preserve each family’s recognizable assembly. A stable seed changes vertex buffers and/or model part orientation/dimensions; changing the swatch lighting alone is not counted as a variant.

This shelf does not convert HUD, telegraphs, attacks, beams, particles or other visual-only signals into inventory models. Enemy and player geometry are separate production lanes. The terrain and water samples are bounded review/export sections of continuous fields, not distance- or FPS-certification. Indexed seed coverage means 100 generated samples per semantic family, not 100 Blender-authored objects or pre-exported GLBs. The existing authored coordinate manifest is untouched; the shelf’s model seeds are separate from gameplay spawn/story layouts.

## Verification

- `tests/r16-environment.test.mjs`: constructs **31 × 100 = 3,100** environment assemblies. All 100 geometry hashes differ within each family; positions are finite, indices valid and models nondegenerate. Hashes cover actual positions, indices and part matrices instead of colors. Seeds 0, 31 and 99 are regenerated and checked against identical output for every family. All authored prop families are independently checked against the scene manifest.
- `artifacts/r16-environment/model-matrix.json`: geometry hash, seed, part count, vertex count, triangle count and extents for each sample.
- `scripts/verify-r16-environment-browser.mjs`: production WebGL two-seed canvas comparison per family, nine-up example images, and offline GLB export verification at the maximum uint32 seed. The binary test checks glTF v2 header and declared length; it is not a Unity import or user hardware benchmark.
