# Mesh SDF Factory Kit 0.1
A reusable, local mesh-to-distance-field baker. The exact triangle surface remains the asset; the field is a generated derivative. A signed distance reports negative inside, zero on the surface, and positive outside. Values and grid coordinates stay in the input model's units.

## Asset layout
```text
Object / id
├── Source             editable mesh, import file or Factory generator
├── Render             render mesh, LODs, materials and textures
├── Motion             skeleton, animation, bones and attachment points
├── Physics            colliders, explicit capped volumes and SDF derivatives
├── Validation         closed-mesh checks, reference images, behavior reports
└── asset.manifest     source revision, units, axes, settings and references

Environment / scene id
├── Instances          stable object IDs and transforms, not copied mesh data
├── Systems            water and physical use, composition and render bindings
└── Validation         checks with the complete scene assembled

Terrain / region id
├── Chunks             shared world-grid samples, height and terrain meshes
├── LocalVolumePatches  optional sparse 3D overrides for actual voids/overhangs
└── Validation         chunk seams and handoff checks
```

The kit contains real capped-mesh bakes from the P35 serpent at two jaw poses. These are the **liquid cavity proxy**, not the exterior creature mesh and not the original ship/giant ingress envelope. The actual runtime and source-art references remain separate. Example manifests show each domain's dependencies.

## Build
No external package is needed to bake. Use a modern Node installation.
```sh
node src/cli.mjs examples/cube.json examples/my-bake 48 signed
node test/kit.test.mjs
```
The input JSON has `positions: [x0,y0,z0,...]` and zero-based `indices` in triples. Use a triangulated OBJ or the `fromBufferGeometry` adapter for loaded assets. The baker takes local positions; apply an authored transform before baking if it belongs in that asset. Environment placement applies separate translation, rotation, and uniform world scale.

## Choose one runtime format
| Form | Best use | Limitation |
|---|---|---|
| Full F32 grid | Debugging, rebakes, accurate offline lookup | 4 bytes per grid sample |
| RG8 atlas | Small objects in WebGL2 | Decode bytes before interpolation; eight fetches per full 3D lookup |
| Sparse R16 bricks | Large volumes whose useful distances are near a surface | Clip to the chosen band; block indirection and metadata can outweigh the saving for a small dense asset |
| Selected R16 Z slices | Effects such as upright water in one jaw | Preserves the sign/contour in each selected plane; it is not an independently computed 2D Euclidean field |
| Extracted OBJ | Review, editing or interchange | Remeshed at grid resolution; cannot recover the original mesh, UVs, materials or rig |

Every output publishes origin, step, dimensions, byte order, sign convention, and clamping band in `manifest.json`. Axis order is X fastest, then Y, then Z. Deliberately padded domains keep boundary distances positive. Samplers clamp outside the stored extent, so use the manifest bounds for culling and do not treat clamped magnitudes as exact far-away distances. Signed topology checks find open and nonmanifold **edges**; they do not exhaustively repair self-intersections or ambiguous shells. Open meshes get an unsigned field or a clear error when signed output is required. Cap a cavity deliberately and keep the authoring mesh. Do not “fix” sign by silently filling openings. Thin details smaller than one grid cell need a higher resolution.

The source triangle file is authoritative. Generated data belongs in a cache keyed by source hash, pose, units, recipe and version. Only pack the runtime representation the consumer actually uses. The provided WebGL2 adapter samples native RG8 and interpolates decoded distances. Consuming a physics SDF and drawing the original detailed mesh are independent.

## Relics next
Use the selected water-height slices as a mouth-fit map, interpolate by gape and height, and keep liquid height aligned to gravity. Use the same fitted boundary for the water shader and supported hull samples. A localized upward bulge can sit inside the fitted lip; flow over a low rim should be visible spill, not a bigger floating bowl. The delivered game remains P35 until that visual cutover is separately integrated and tested.
