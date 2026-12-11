# R14 — Distant spruce silhouettes

Distant trees are now **fixed, crossed alpha cutouts**, not camera-facing billboards or replacement geometry for close trees. The source is the actual procedural mesh: the full forest spruce foliage mesh for ten recipes and three welded-hero spruce representatives. Close and middle distances keep their original geometry and plant placement matrices; shrubs retain their own mesh LODs.

## Bake, then compose

1. `factory-roJ/r14-spruce-card-sources.mjs` exports positions, indexes and vertex color from the editable factory source.
2. `factory-roJ/r14-bake-spruce-cards.py` depth-rasterizes the real mesh from positive Z and negative X, supersamples the alpha edge, applies bounded directional color and edge padding for texture mips, then packs all 26 cutouts into one 1024 × 512 RGBA atlas.
3. `src/r14-spruce-cards.js` gives each recipe two orthogonal mapped planes (four triangles) and one shared cutout material. The card has 11% extra horizontal extent without changing pivot, plant placement, or collision. Geometry never tracks the camera. Alpha-tested depth avoids sorting transparent rectangles; regular scene fog still applies. Cards don't cast geometric shadows.
4. The authored forest keeps the existing LOD bands, page limits, and stable slots. With its atlas cached, the streamed exterior selects cards at its existing distance tier. Named hero spruces retain both mesh LODs and gain a third distant level; seed-controlled heroes pick a representative bake and fit it to the original width/height. If the pack is unavailable, every site falls back to its prior mesh.

## Proof and reproducibility

```sh
node factory-roJ/r14-spruce-card-sources.mjs /tmp/r14-spruce-meshes.json
python factory-roJ/r14-bake-spruce-cards.py /tmp/r14-spruce-meshes.json public/expedition/spruce-cards/r14-spruce-cards
node --test tests/r14-spruce-cards.test.mjs
```

The mesh hashes, per-view alpha hashes, triangle counts and atlas hash are in the atlas manifest. At identical Hall sample points, the existing plant matrices, tier counts and batch counts match. The far tier uses 4 triangles instead of 526 per spruce. The test measured 338–361 far spruces, with 176,436–188,442 fewer submitted foliage triangles at those sampled positions. This is a geometry budget reading, not a device frame-rate claim.

Crosses remain inherently less faithful from directly overhead; distance activation leaves the existing near silhouette/shadow path in place. Representative cards don't preserve every twig on a unique named hero, and no asset was widened for collision.

The assembled browser fixture built the game, loaded the atlas and rendered the same fixed cross from eight angles (0°, 24°, 45°, 67°, 90°, 135°, 180°, 270°), with the tree still readable, a transparent background and exactly four triangles at each angle. It also rendered both the Hall and streamed bridge with the assembled card tier active. The Hall shot recorded 359 authored and 103 streamed cards; the bridge shot recorded 279 authored and 154 streamed cards available to their batches. See `artifacts/r14/spruce-cards/browser.json` and `fixed-cross-three-angles.png`. Counts are active batches before frustum culling, not pixels or frame rate.
