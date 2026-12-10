# R8 | The Thicket

**Spine intent:** make the conifer regions feel like woods you have to force your way through, while keeping the relic route intact.

- **Geometry:** seeded, tapered evergreen boughs and three shrub silhouettes (broadleaf, upright brush, and low frosted clusters). Layered foliage is real mesh geometry. Nearby branches are modeled; lower-detail silhouettes are used farther out. The detailed welded R7 spruce at existing placements remain unchanged.
- **Placement:** a separate kit uses a layered noise field, bench-spaced candidate grids, actual grounded pivots, and tests against existing objects, trails, the camp, and relic sites. The first three conifer regions receive exactly 2,407 additional spruce and 7,865 additional shrubs. The other regions are not converted to forest.
- **Movement:** branch and shrub proximity set a smooth traversal penalty; greater overlap slows you more. The thickest spots reduce walking, sprinting, and dodging to 15% of ordinary target speed. Leaving brush restores normal movement. This is a soft slowdown, not solid foliage collision, so a player can always crawl back. It uses the existing native movement adapter rather than a second movement system.
- **Rendering:** plants share procedural recipes and grouped near/far instanced meshes. Turntable grids expand each generator to 100 seeds for visual review; the shipped forest reuses 10 tree recipes and 15 shrub recipes with transform variation.
- **Review:** see `artifacts/r8/` for placement counts, the two 100-seed sweeps, multi-angle render sheets, and desktop browser proof. Route clearance is sampled across all 36 authored centerlines; the browser runs a keyboard walk and reset in all six regions and enters a real brush patch. Not a hardware performance certification.

Run `node serve-preview.mjs` and open `http://127.0.0.1:4173/?expedition=0` to play. The interactive procedural reviews live at `/scripts/thicket-review.html`. Use the seed, scale and angle controls or click a tile to inspect its exact settings.

The next spine checkpoint is a full relic approach: find the route again after pushing off-trail, read the landmark, and claim the relic with normal controls. This pass does not estimate campaign playtime.
