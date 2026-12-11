# Character Foundry Kit v1 · Relics of Jotunheim

**Intent.** A character recipe describes a reusable design rather than a renamed copy of one fighter. A reproducible seed picks defaults; deliberate overrides can combine any facial structure, body, complexion, and styling the shared adult-biped rig supports.

## Start here

1. Unzip the playable build and run `node serve-preview.mjs`.
2. Open `http://127.0.0.1:4173/character-foundry.html`. **Compare lineages** shows eight fictional anatomies; **Compare builds** groups seven physiques within the selected lineage. **One character** and **Face close-up** let you check one recipe and its rig.
3. Save or reload the recipe as JSON. The same complete recipe gives the same geometry, rig, and finish. **Export skinned GLB** packages the outfit, eye and hair parts, weighted joints and Idle, Walk and Run clips. **Try this character in Relics** loads the exact design in the expedition; that link changes visuals only.

## Composition

- **Fantasy anatomy:** Human, Elf, Dwarf, Giant, Orc, Troll, Halfling, Draugr. These are a set of authored *fictional biped* presets, not an exhaustive list of possible species and not an attempt to encode real-world ethnicity as anatomical rules.
- **Shape:** Stature (1.15–3.23 m), shoulder span, waist fullness, hips, body depth, and leg proportions. Face width, jaw shape, cheekbones, brow, nose, chin, ear size and ear tip are independent controls. Thin vs broad or tall vs short variants keep the same continuous weighted skin topology.
- **Appearance:** 13 skin/creature colors, seven hair styles, eight hair colors, seven eye colors, and four adventure palettes plus a base layer. Any available complexion and hair color can be assigned to any profile. Fitted garments are sculpted offsets and color regions on the continuous body; they are not separate removable garment assets. Hair sweeps and fantasy tusks have their own fitted attachments. Eye patches conform to the actual closed face and are not protruding eyes on the legacy rig.
- **Rig:** The same shape map moves mesh coordinates and rest joints. The 22-joint walking and ground-foot solver takes the generated limb lengths. Built-in runtime collision, camera bounds, abilities and encounter rules remain the game's existing ones. A giant appearance does not enlarge the collision capsule or grant different reach.
- **Fidelity:** These are reusable stylized 3D models. Physically based shading with procedural vertex finish is included; this is not a photoreal skin/cloth texture-baking pipeline. Non-biped bodies and facial animation are outside this v1 rig.

## Reuse outside Relics

The standalone kit includes source, example recipes, and an offline exporter. Node 20+ and the pinned Three dependency are required for source use; the prebuilt Relics ZIP does not require npm.

```sh
npm install
node scripts/r17-export-character.mjs examples/character-elf.json elf.glb
node scripts/r17-export-character.mjs examples/character-mountain-kin.json mountain-kin.glb examples/character-profiles.json
```

The browser app uses the same `createFoundryCharacter(recipe, { profiles, solveIK })` API. `defineCharacterProfile(id, definition)` validates additional biped presets for a caller-supplied registry. Extra profile definitions travel alongside their recipes. Built-in recipe JSON round-trips through the browser without external references. The CLI worked with the example custom Mountain Kin profile and needs no browser during export.

## Proof

The evidence archive includes the eight-lineage and seven-human-build renders, browser recipe reload, GLB structure and named motion clips, geometry/audit receipt, CLI custom-profile example, and a gameplay entry/movement/reset check. Joint envelopes are tested numerically and sampled in motion. This is not an all-hardware or commercial art sign-off.
