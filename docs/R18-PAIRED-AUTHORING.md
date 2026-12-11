# R18 · NexusHuman reference and paired authoring

For Relics character/asset work: when a procedural operation is attempted in Blender, attempt the equivalent from the **same canonical recipe** through Nexus Authoring too. Record successes, unsupported operations, and actual differences. Preserve a Blender result if Nexus cannot do a step; do not call a Blender import a second authoring implementation.

1. Freeze the seed, recipe, input geometry/procedural calculation, scale, coordinate convention, palette and pose timestamps.
2. Execute the native Blender and Nexus Authoring branches independently. Both should author from the shared source; neither uses the other's GLB as a shortcut. Export and reimport when supported.
3. Compare side by side using identical camera, lighting, time and downstream renderer. Report measured geometry, materials and pose parity separately. Where useful, add independent native rendering as a second comparison, not as a substitute for artifact parity.

## What NexusHuman informs

[NexusHuman](https://github.com/LuminaryLabs-Dev/NexusHuman) packages the [MS-Human-700 anatomical reference](https://github.com/LuminaryLabs-Dev/NexusHuman/blob/main/assets/models/ms-human-700/model-manifest.json), pinned upstream at `f3b6013629c7b94f8ee93fd977b161fa8350f9bc`. The [right-leg MJCF](https://github.com/LuminaryLabs-Dev/NexusHuman/blob/main/assets/models/ms-human-700/assets/body_primary/Body_Leg_Foot_r.xml) gives segment offsets from which this test derives a knee split. Using the distances between the femur/tibia/talus model body origins, not a claim about anatomical joint centers, the reference split is 50.2674% upper segment / 49.7326% lower. The selected human recipe was 50.6864% upper; the rebalanced recipe moves the neutral knee +3.245 mm, keeping the hip and ankle pinned. The same continuous y remap moves mesh vertices, normals, and bind pivots. No NexusHuman meshes, muscle model, or simulator were imported.

[NexusHuman's gameplay documentation](https://github.com/LuminaryLabs-Dev/NexusHuman/blob/main/gameplay/README.md) also provides useful ideas for stance-foot anchoring, knee and ankle limits, pelvic weight transfer and layered gait. It explicitly separates the authored kinematic gameplay controller from the public MuJoCo model; this paired build tests a sample knee motion, not physical or medically validated muscle simulation. Use separate art references for plausible eyes, lids, hair, clothing and build differences; a skeleton does not provide those surfaces.

## Reproduce

The harness is in `scripts/r18/` and uses NexusEngine commit `c674a53e054640f5acc035180a2f3fe1d7d4fe03` locked in the Relics source. Run `bash scripts/r18/run-pair.sh` with the game's Node dependencies and Blender available. It runs the shared math once, then drives independent native authoring APIs, producing two GLBs, an editable Blender file, and receipts. The viewer consumes the two GLBs from `public/r18/`. Open `/r18-compare.html` on the existing local server.

The APIs overlap in mesh creation, bind rig, weights, animation, materials, export and reimport. They are not identical: Blender has its own editor/operators, and this pinned Nexus Authoring's “remesh” API is a bounded refinement operation, not Blender voxel remesh. Treat unknown modifier/bake parity as untested. On this run, inspect `paired-webgl.json` in the handoff for the measured comparison.

## Boundary discovered

The dense 53,182-point / 106,292-triangle source authored and exported, including on Nexus, but the Nexus importer rejected its emitted corner-expanded geometry because the mesh contract only accepts 100,000 source vertices per mesh. Blender completed the dense round trip (excluding its armature display helper). The shared comparison was rerun at a **30,300-triangle** resolution in both tools. Blender's indexed export has 15,186 position entries; Nexus emits 90,900 corner entries. They represent the same surfaces at a different indexing/storage cost. Keep the dense behavior a visible limitation; don't silently downgrade finished art or claim equal asset sizes.

Nexus reimport also rejected ordinary float32 inverse-bind rounding: the measured drift was 5.74e-8 m, above its strict 1e-8 m check. The final paired recipe snaps neutral joint positions to an exactly representable 2^-20 m grid (less than half a micrometre axis-wise), then derives local translations, skin and animation from that same recipe for both tools. This is a source-side precision accommodation, not an importer patch.

The first successful posed comparison found a **visible** default mismatch even when the measured positions agreed: Blender's material showed both faces, while Nexus defaulted to backface culling and hid the inward-facing eyelid patches. The final paired recipe explicitly authors a two-sided material in **both** backends; the comparison viewer never changes materials to hide the discrepancy. The first visual catch remains in the evidence. This is an intentional shared hero-fixture surface policy, not a recommendation to turn off culling for every game material.

## Final paired result

Both native GLBs exported and reimported with 22 joints and 30,300 triangles. Independent playback matched all sampled positions in both directions. Maximum positional difference at rest was about 0.000081 mm; at 0.50 s in the knee probe it was about 0.011 mm. Same-renderer mean RGB delta was under 0.001 of 255 in both views, after matching sidedness. Native encoder storage is still different: 1,056,556 bytes for Blender and 8,372,688 bytes for Nexus. This verifies this shared fixture and pose, not parity for everything in either authoring tool.
