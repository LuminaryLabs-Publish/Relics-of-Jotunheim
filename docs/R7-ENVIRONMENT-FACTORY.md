# Relics of Jotunheim — R7 Environment Factory

R7 keeps shape, finish, and placement separate. The goal is assets that look as if their parts belong together, then fit the game rather than just a turntable.

- **Spruce Wood Kit** connects the trunk, scaffold limbs and modeled twigs through sockets in the parent surface. Both LODs have one indexed bark shell with shared vertices and averaged normals at the joins. Needles and snow remain distinct render meshes. The gray clay views are proof of connections, not of material shading.
- **Spruce PBR Kit** supplies dielectric color, roughness, and fine normal relief steered by the modeled wood fibers. It does not change mesh topology.
- **Rock, Totem, Mountain** supply 100 variants each. Rocks have fractured, bedded and rounded families; the totems use carved dimensional motifs; mountains have distinct ridge and summit profiles. Each family has two geometry detail levels. Mountains use the skyline mesh in the game.
- **Placement Kit** reads reviewed asset recipes and independently controls where they go. The baked manifest assigns 100 spruce, 100 rocks, 100 totems and 100 mountains to six existing regions. It checks trails, shrine space, nearby props, terrain, tree wind envelopes and visible skyline clearance. It leaves the 36 existing spruce positions and the expedition route/rune data intact. Other original distant proxy meshes are replaced by the new mountain skyline.
- **Runtime** reconstructs geometry deterministically on region load from the authored placement/seed manifest. It does not generate new terrain or reroll placements during play. The package also includes six optional static spruce GLBs for interchange; the custom bark shader and wind live in the game code, not the static GLBs.

Run `node serve-preview.mjs` from the extracted folder and open `http://127.0.0.1:4173/?expedition=0`. Use the region selector for the other areas. The spruce review lives at `/spruce-review.html?pass=11`, the seed grid at `/spruce-review.html?pass=11&grid=1`, and the unshaded geometry at `/spruce-review.html?pass=11&wood=1&join=1&clay=1`.

Evidence: all 100 spruce seeds × two LODs passed one-shell, edge winding and geometry checks; rock, totem, and mountain equivalents have independent geometry and browser contact sheets. `tests/r7-placements.test.mjs` checks all 400 exact placements against their generated bounds. The 60-second reel uses captured review and in-game camera shots, not a performance benchmark. Target hardware and frame-time certification are not covered.

[Download the 60-second R7 highlight reel](media/relics-r7-highlight.mp4).

100-variant contact sheets: [spruce](media/r7/spruce-grid.png), [rocks](media/r7/rocks-grid.png), [totems](media/r7/totems-grid.png), and [mountains](media/r7/mountains-grid.png).
