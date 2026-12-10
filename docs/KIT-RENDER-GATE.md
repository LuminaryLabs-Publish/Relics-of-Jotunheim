# Procedural kit render gate

Use this gate for each new or revised procedural asset kit. R6 applies it to young spruce first. The rest of the existing kit catalog has not been retrofitted.

1. **Give noise a job.** Use a repeatable seed and smooth layered frequencies: broad changes to structure, medium variation where parts attach or cluster, fine variation in surface appearance. Give independent features separate noise channels. Preserve defining anatomy, safe placement, clearances, and LOD budgets; use bounded controls, not arbitrary vertex displacement.
2. **Render one asset large.** Check the silhouette at gameplay distance and zoom in on joins, shading, material scale and overly sharp features. Check motion at rest and under stress when the kit animates.
3. **Render it from multiple angles.** Include front, side, back, low and top. Look for floating or buried parts, repeated bands, visible seams, reversed surfaces and artifacts that one angle hides.
4. **Render 100 distinct seeds in a comparable grid.** Keep framing and lighting fixed. Randomize each kit's meaningful controls per seed and include boundary settings. Preserve the seed and control values so a bad tile can be reopened. Never count a numeric mesh check as a visual review.
5. **Fix and rerender.** Keep an isolated render, multi-view sheet, grid and settings manifest for the final revision. Verify both detail levels, reimport shipped assets and walk the assembled game scene where applicable. Record what was actually checked.

## Spruce R6

- Four controls: octave count, shape variation, surface variation and snow coverage. **Randomize** picks a new seed and settings. **100-seed grid** uses a repeatable sweep; click any tile to recover its exact sliders.
- Smooth noise varies trunk bend, branch length and tier heights, needle shading and snow clustering. Smooth patches replace pointed snow pyramids. Footing is fixed, canopy spread is bounded and snow geometry is budgeted at both detail levels.
- The grid shows inspection variants. The game ships three approved-for-this-build pre-baked seeds, each with two static GLBs. The in-game wind and bark shader are separate from those GLBs.
- Run `node serve-preview.mjs`, then open `http://127.0.0.1:4173/spruce-review.html`. Add `?detail=1` for the close-up or `?grid=1` for the grid.

### What the R6 sweep changed

The first geometry sweep flagged an outlier over a 2 m radius and exposed excess triangles at high snow settings. The kit now caps canopy radius at 1.94 m and prioritizes snow patches by the accumulation field within separate close/far budgets. The three shipped variants use 25,228–28,080 triangles close and 3,228–4,056 far. The 100 review variants are not pre-baked or shipped as game content.

The final thumbnail scan shows different crown widths and patch groupings without changing the upright silhouette. The low and top angles expose branch and snow joins; the close-up shows that the snow is less pointed, although its outer edges still read stylized at macro distance. Keep that limitation visible rather than treating a passed test as a realism score.
