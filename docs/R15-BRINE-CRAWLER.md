# R15 · Brine Crawler hero art

## Scope

Brine Crawler only. The R14 Foundry matches the supplied screenshot at profile ID `brine-crawler` (not Fir Ghost, Antler Harrow, Foam Hunter, or Shoal Splitter). The rest of the roster, all encounter stats and placement, route generation, other art, and publication workflows are untouched.

## Review loops

1. **Anatomy and sculpt.** Replace the isolated white chest and blue pads with a low, saltwater-adapted reptile. Carve a broad cranial plate, sunk eye sockets, jaw seam, shaped shoulders and hips, and four toes per foot. Wrap the contours into one volume, smooth the anatomical joins, then reduce and UV unwrap. The eye and keratin claws are separate materials/tissues, not seams in the skin.
2. **Material and silhouette refinement.** The initial rendered back had round, repetitive sculpt masses and a uniform pebbled sheen. Substitute tapered osteoderm shields, deepen the nose and jaw contrast, vary dorsal patina, and transition coarse body scales to finer muzzle scales. Bake base color, tangent-space normal, AO, and roughness. The glTF ORM packs R=AO, G=roughness, B=metalness (zero for dielectric hide). Eye and claw response are authored separately. No baked directional lighting in base color.
3. **Deformation and integration.** Author an eighteen-joint rig, with blended shoulder/hip/head weights and firmer foot ownership. Batch the original twenty-three mesh objects down to five by tissue. Share the GLB across independent skeleton instances. Use the existing movement and telegraph clock to drive two-bone legs, tail, head, and body. The older visual stays available only as an asset-load fallback. No changes to collision, spawn, health, damage or encounter ranges.

## Replay

Unzip the playable package. Run `node serve-preview.mjs`. Open `http://127.0.0.1:4173/enemy-foundry.html?model=brine-crawler` to rotate the creature, or `http://127.0.0.1:4173/?expedition=4` and press J near camp to start the first Serpent Coast hunt. The project-source package overlays the exact R14 source archive: replace paths as listed, then run the existing build. The standalone `.blend` contains the rig, packed maps, and review cameras/light. The build script reconstructs the model and procedural bakes with Blender 4.3.

Notes: `glb-receipt.json` checks welded topology, normalized skin weights and exact material channels. Native renders are not a claim about every pose or hardware. The turntable, if included, is a Foundry review rather than a gameplay recording.

## Results

- Exported body: 14,494 welded vertices and 28,984 triangles, one watertight connected component. Eight thousand vertices with meaningful secondary joint weights. Five skinned mesh objects total, including the separate eye and keratin tissues.
- Final GLB: 5,601,100 bytes. Its exact topology and base-color, normal, occlusion, and metallic-roughness channels pass structural checks.
- Chromium: six views of the new rival plus an unchanged coastal neighbor rendered through the actual Foundry. A normal Challenge click on Serpent Coast loaded the replacement in the active hunt; pressing R cleared it. No browser errors. This is visual/entry/reset validation, not a complete new combat playthrough.
- All 273 existing project tests passed. No GitHub or Pages publication.
