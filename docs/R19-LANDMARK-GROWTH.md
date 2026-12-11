# R19 · Grow the frame, then fill the form

**Art issue:** The reference character reads as an exaggerated V because a single widening field pulls the shoulders and arms far out while narrowing the trunk under them. Do not fix that by uniformly shrinking the upper body or scaling the whole character.

## Canonical composition

1. **Skeletal lengths.** Hold ground and chosen stature. Reallocate the length of the legs and trunk independently. Retain the fitted pelvis, ribs-to-neck progression, and stable joint order. A longer torso makes for a different build at the same height; it is not a vertical scale of the clothing.
2. **Trunk sections.** Use separate pelvis, waist, ribcage and clavicle landmarks. Add mass around the ribcage and pelvis first; add independent fullness around the waist. Anchor the upper arm to the shoulder line, then fit the mesh around the new pivot. Use a monotone blend between torso and arm to avoid overwriting the armpit with a global width multiplier.
3. **Limb sections.** Trunk fill affects trunk volume; limb fill changes the arm and leg mass around their own landmarks. Same map moves the weighted surface and rest joints, and head accessories stay attached. The game keeps its existing motion/controller logic. Changing appearance does not change gameplay collision or reach.

New Human recipes default to **Landmark growth**. Existing fully saved v1 recipes without a model field resolve to **Original silhouette** and keep their old dimensions; choose Landmark growth to opt in. The other fictional lineages retain their original default shape maps, but this new model can be selected explicitly. Torso length, trunk fill, and limb fill are enabled only in Landmark growth. The module is a stylized shape generator, not a medical growth trajectory or an age classifier.

## Why these variables

A [longitudinal stature, sitting-height and leg-length study](https://pubmed.ncbi.nlm.nih.gov/21561299/) supports treating vertical segments as independently changing during development rather than prescribing uniform scale. The [ANSUR II report](https://dacowits.defense.gov/LinkClick.aspx?fileticket=EbsKcm6A10U%3D&portalid=48#page=3) distinguishes adult breadths and depths and gives useful measurement vocabulary; this model does not treat a U.S. Army sample as a universal target or derive its numeric parameters from population means. The [NexusHuman MS-Human-700 leg reference](https://github.com/LuminaryLabs-Dev/NexusHuman/blob/main/assets/models/ms-human-700/assets/body_primary/Body_Leg_Foot_r.xml) still informs the procedural knee split of the paired proof. Art controls are tested and repeatable, not claimed as anatomical population benchmarks.

## Same-recipe measurement

For the 1.80 m human test recipe, measured outer shoulder-to-waist breadth went from **1.96× to 1.46×**. Measured model shoulder breadth went 848→710 mm with sleeves and deltoids, waist breadth 433→485 mm, and hip breadth 507→543 mm. These are comparable samples of this mesh, not a standard human ratio. Fuller builds expand both rib depth and limb contours without changing stature. The longer-trunk recipe increases the tested hip-to-neck segment from 651→710 mm, still at 1.80 m.

Browser proof: front and oblique views of four same-height recipes; the model switch, a trunk-fill change, loading the exact recipe in Relics, moving, and resetting. Data audit: 100 human seed/shape combinations computed actual weighted meshes and checked finite geometry, 22 joints, preserved topology and positive sampled width/height mapping.

## Paired native proof

Run `R19_PROPORTION=landmark-growth-v2 bash scripts/r18/run-pair.sh` to run the identical canonical recipe through independent native Blender and Nexus Authoring paths. Both exported and reimported the revised model with 30,300 triangles and 22 joints. Independent playback compared the rest and 0.50 s knee-test views using matched lights/camera; maximum compared surface position delta in the bent pose was about 0.011 mm. Dense remesh/clinical biomechanics not implied. The full-density R19 browser shape preview and the lower-density matched authoring fixture are intentionally distinct representations. The previous no-push/sandbox constraints stand.
