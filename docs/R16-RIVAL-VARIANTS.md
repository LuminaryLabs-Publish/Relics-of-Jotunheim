# R16 · Repeatable rival anatomy and materials

Apply a model seed in **Enemy Foundry** or pass `createR13EnemyModel(recipe, {variantSeed})`. The authored identity and existing encounter rules stay fixed. Seed `0` and the absent option use the R15 look; a nonzero seed rebuilds the anatomy and material finish deterministically. The dedicated Brine Crawler receives the same seed and is handled by its separate art pipeline.

## Review order

1. **Identity and skeleton.** Start with the exact authored regional profile and behavior. Keep its human, hunter, heavy, caster, quadruped or spectral rig, garment slots, weapon, and posture language. Derive independent keyed channels from the stable rival ID and selected seed; no dependency on model iteration order or global random state.
2. **Proportions.** Vary height by up to 5.15%, width by up to 8.25%, and bulk by up to 9.85%, with smaller ranges on already broad heavy and quadruped forms. Validate global bounds. Neither collision nor tactic reach is varied here.
3. **Fit.** Scale a skull and its whole face/helmet group, the arm and its entire child sleeve/elbow/hand/grip/item chain, and the waist/leg or tail/cloth group as appropriate. Don't scatter detached parts to manufacture variation. These are still the existing fitted kits; this does not claim every legacy humanoid is a single watertight skin.
4. **Finish.** Drive existing PBR channels with bounded dust, dampness, and trim wear, even at identical proportions. Preserve archetype palette contrast. Cloth, fur and organic layers stay dielectric; only the existing metal channel varies metalness. This is material parameter work, not a conversion to unique hand-painted textures per seed.
5. **Verify.** Sit the placed model in idle and attack poses, compare repeat renders, check gear attachments and silhouette, and confirm the original build's fingerprints.

## Evidence

- **53 rivals × 100 seeds = 5,300** actual Three.js model assemblies besides Brine Crawler, with **233,700** mesh instances audited. Each profile yielded 100 distinct spatial envelopes and full model fingerprints. The check validates matrices, position and normal data, PBR ranges, expected support count, arm/weapon socket hierarchy, finite bounds, canonical wardrobe and equipment, and deterministic reassembly.
- All 53 default source models match the recorded R15 fingerprints exactly in idle and strike; explicit seed `0` matches too. The baseline fixture fingerprints geometry streams, per-node transforms and material parameters, not just catalog strings.
- R16 Foundry visual checks exercise a representative subset. Software WebGL screenshots only establish rendering, not target-platform performance or a visual review of all 5,300 models.

Reproduce data verification: `R16_RIVAL_RECEIPT=artifacts/r16/rivals/geometry-audit.json node --test tests/r16-rival-variants.test.mjs`. Use `scripts/verify-r16-rivals.mjs` with the production build URL to rerender Foundry samples.

The production Foundry rendered **24 captures** with zero browser errors: original, seeds 1 and 33, and seed 33 in side-view telegraph for six actual enemies (Hearth Votary, Scree Breaker, Fir Ghost, Foam Hunter, Salt Priest, and Sky Veil). Within each enemy all four images had distinct output hashes. `artifacts/r16/rivals/rival-seed-contact-sheet.jpg` shows the visual check; `browser/receipt.json` records the exact choices and hashes.
