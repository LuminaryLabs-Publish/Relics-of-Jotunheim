# Relics R16 · Repeatable model families

Choose a seed, generate a model, inspect it, and use the same seed again. R16 does not randomize combat rules, encounters, routes, collision or default art. The normal game stays on the previous production art path unless a model seed is requested.

## Use the playable build

Run `node serve-preview.mjs` at its root. Open `http://127.0.0.1:4173/enemy-foundry.html`. Seed 0 is **Original** for characters. Select a rival, enter an integer seed, choose **Build seed**, compare angles and telegraph pose, and export a GLB. The Foundry export is a model, not the game AI or animation system.

- **Player:** `/scripts/r16-player-lab.html` compares the original and five seeds in one view. Type an arbitrary seed to inspect it alone or load it into the game. The selected seed rebuilds the vertices, the joints, and the IK measurements. Skin, foot and fitted clothing color share the existing surface.
- **Rivals:** all 54, including the separate Brine Crawler hero rig. Brine reruns a continuous local anatomy transform on hide, eyes, claws and bind pivots, with tangent/normal correction. The exporter preserves its baked PBR maps. The other 53 vary anatomy and fitted equipment transforms and retain their original modular geometry and material system.
- **Environment:** `/r16-environment.html` creates inspectable and exportable versions of 31 terrain, foliage, architectural and prop families. Review any uint32 seed or use the 100 preset entries. The chosen gameplay seed also affects mounted rock/totem/skyline models, the arena dummy/relic, and trophies. Models such as river reaches and bridges remain available as independent shelf variants; no new terrain layout is silently substituted into the game.

A direct seeded play link is `/?expedition=4&modelSeed=23`. Normal play omits the modelSeed query. The browser runs the variant assembly when asked and does not ship a directory of 8,600 duplicated binaries.

## Verified coverage

- 100 real player shapes, with the same existing 22-joint pose controls, stable fitted clothes, ground and proportion checks.
- 5,300 assembled sampled models from the 53 modular rivals, plus 100 Brine GLBs generated in memory and audited individually. All 5,400 were distinct. Brine retains the one closed skin and evaluated normalized normals, tangents, bounds and 18 bind joints. Its original GLB bytes are unchanged. Chromium rendered 100 Brine seed images and checked seven three-view rival comparisons. More view and material review receipts are included.
- 3,100 generated environment assemblies across 31 families, including the eight authored prop kinds, plus set-piece, landscape, prop and foliage factories. Rendered 62 cross-seed world swatches, and exercised both arbitrary 32-bit seeds and GLB export.
- The production browser loaded the seeded player and Brine Crawler in Serpent Coast and reset cleanly. It exported the skinned PBR Brine and a four-piece waystone from the visible UI. 283 regression and factory tests passed.

The assembly check additionally requires mated bounds for six authored structural/decorative families across 100 seeds each; the waystone cap is reseated against the actual seeded shaft and not a fixed height.

This pass proves repeatable model generation and representative visual behavior, not 8,600 individually art-approved assets. The Brine Crawler is the hero-art benchmark. R16 does not mean every legacy rival or prop has been rebuilt as a continuous sculpt or received a new set of texture bakes. No hardware FPS, Unity or headset qualification; no publish or push.
