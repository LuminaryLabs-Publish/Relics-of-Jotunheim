# R11 landmark and surface recipes

R11 decorates the existing world. It does not replace the path graph, the riverbed field, asset IDs, placement transforms, or gameplay collision. Each placement has a stable recipe derived from its category, region, asset ID and existing world anchor. Reusing an R7 source mesh at a different anchor no longer guarantees the same presentation. The selected recipe is shared by both display LODs.

| Review pass | Rock | Totem | Mountain | Path and shore |
| --- | --- | --- | --- | --- |
| 1 | Anisotropic body mass and varied crown height | Mass, width and height wrapped around the source engravings | Ridge mass varies inside its existing skirt | Large earth-tone patches in world coordinates |
| 2 | Buried base with tilted, weathered slabs above | Shifted upper shaft and crown above an intact foot | Leans the upper ridge without rotating or moving the skyline instance | Central wear, with rougher shoulders |
| 3 | Inclined fractures and asymmetric formations | Changed crown facets and band silhouette | Alternating spurs and scree facets | Sorted gravel tongues and sand pockets |
| 4 | Mineral albedo and reduced brightness at wet contacts | Mineral and wet-stone tonal response | Seeded regional snowline, erosion, and albedo | Local wetness and frost at suitable banks and shoulders |
| 5 | Final seams and patina | Weathering and subtle exposed stone around the tilted crown | Broken strata with regional ridge colour | Broad/micro detritus with no widening of path or shoreline |

The boundary between the existing geometric or gameplay footprint and presentation is explicit: a deformed model never expands beyond the base mesh's radial envelope, and its contact height and scene transform stay fixed. No new topology is introduced, so the R7 triangle budgets hold. Bank and tread appearance are applied only through the shader/vertex colour layer, not height, roads, water physics, crossings or the movement adapter. The exact autumn/winter look and perceived visibility should still be reviewed in the integrated build.

Evidence: `artifacts/r11/landmark-audit.json` records actual changed cases per pass for all 300 authored placements and 800 path/bank samples. Six gallery PNGs show 100 real placements per family, plus an R10 versus R11 pass progression with material, clay and multiple view angles. `node --test tests/r11-landmarks.test.mjs` checks world-pose inputs, anchor heights, bounded footprints, manifold index continuity, LOD budgets, non-degenerate faces and bounded surface weights. The renderer audit uses Chromium and verifies 100 distinct pixel hashes per family, not merely distinct captions.
