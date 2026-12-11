# Relics of Jotunheim · R13: Hunts and Horizons

R13 carries forward R12’s six expeditions and standalone arena. The goal is more to do in each region, more readable enemies and smoother edges and environmental motion, not replacement of the original play loop.

## Play the pass

1. Unzip the playable build. From the extracted folder run `node serve-preview.mjs`. Open the local URL it prints.
2. Pick one of the six regions. At camp, choose one of its nine rivals and press **J** or click **Challenge**. Use **F** to strike, **Q** to block, **Alt** to dodge and **G** to interrupt with the relic echo. On a win, walk up to the trophy and collect it with **E**. **R** returns to camp; trophies and surveyed stations are retained. The hunts are optional; ordinary exploration needs no combat.
3. Follow the region’s survey notice. Its three stations require different combinations of tapping, holding, settling or crouching. Return to the camp register to turn it in. Existing runes and the **H** return-route prompt are still present.
4. **Inspect all rival models** opens the Foundry used to review the same models as the trials. Change region, choose a rival, spin it or use Face/Profile/Back and the Telegraph pose. Use `?aa=off` for a direct rendering reference or `&volume=low` to cut atmosphere work.

## Built and checked

- **Enemy production:** 54 individually configured rivals across six regions, with separate anatomy, wardrobe, equipment, movement, tactics, warning and encounter recipes. There are 378 independently runnable recipe addresses using seven generators, not 378 unrelated algorithms. Nine tactical families use five attack patterns; each profile has distinct tuning. The visual audit covers six model forms and compares real meshes rather than counting recolors. The enemy model pack includes 54 reimport-verified neutral-pose GLBs. The runtime code is needed for rigged procedural motion, telegraphs and behavior.
- **Expedition breadth:** six separate out-and-back survey loops, 18 field stations, six camp registers, independent save state, dry placement and prop-footprint checks. Original rune positions, map geometry, and saved rune identity are unchanged. Camp trial and survey progress are stored separately.
- **Rendering:** scene-only FXAA keeps the DOM HUD sharp. The native browser fixture verified smoother diagonal coverage and unchanged local color swatches; matched expedition pictures verify tone preservation in the actual depth/atmosphere path. Improved volume-edge separation and distant water shimmer filtering. FXAA picks thresholds by tier and falls back to direct rendering if the framebuffer is unsupported.
- **Forest motion:** fixed-size batches keep authored tree/brush transforms and tier counts. Eight identical views with movement/return reduced CPU-side instance writes from 21,109 to 5,826 (72.4%); touched buffer pages fell from 798 to 715. This is not an FPS claim.
- **Validation distinction:** native browser inputs verify representative fights, survey actions and restart; the deterministic encounter fixture exercises all 54 profiles. All six survey routes have full fixed-step physical evidence, and the whole Hall circuit has native keyboard evidence. Review documents and receipts are in the evidence ZIP. The final title-free reel is separately rendered, not a live frame-rate measurement.
- **Scope:** models are stylized procedural assets, not separately hand-sculpted characters. Unchanged R12 environmental kits are listed in the spine rather than relabeled as rebuilt. Nothing was pushed or published; no target-device FPS was measured.
