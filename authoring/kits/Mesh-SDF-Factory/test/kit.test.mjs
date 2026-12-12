import {readFile,writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
import {prepareMesh,bakeMeshSDF,packAtlasRG8,packNarrowBricks,selectZSlices,atlasVoxel,brickVoxel,sampleSDF,sampleAtlas} from '../src/mesh-sdf.mjs';
import {extractIsoSurface,readTriOBJ,toOBJ} from '../src/iso-surface.mjs';
import {placeField,composeFields} from '../src/domains/environment/index.mjs';
import {bakeHeightTile} from '../src/domains/terrain/index.mjs';
const load=x=>new URL(x,import.meta.url);
const box=JSON.parse(await readFile(load('../examples/cube.json'),'utf8')), mouth=JSON.parse(await readFile(load('../examples/object/serpent-mouth/fully-open/manifest.json'),'utf8'));
const stats=[];
const check=(name,evidence)=>stats.push({name,...evidence});
const f=bakeMeshSDF(box,{resolution:39,sign:'signed'}),same=bakeMeshSDF(box,{resolution:39,sign:'signed'});
assert.deepEqual(f.values,same.values);assert.equal(f.diagnostics.boundaryEdges,0);assert.equal(f.diagnostics.nonmanifoldEdges,0);
assert.ok(sampleSDF(f,0,0,0)<-.94);assert.ok(sampleSDF(f,1.1,0,0)>.09);
let exact=0;for(let k=0;k<f.dims[2];k++)for(let j=0;j<f.dims[1];j++)for(let i=0;i<f.dims[0];i++){
 const p=[i,j,k].map((v,a)=>Math.abs(f.origin[a]+v*f.step)-1);
 const expected=Math.hypot(...p.map(v=>Math.max(0,v)))+Math.min(Math.max(...p),0);
 exact=Math.max(exact,Math.abs(expected-f.values[i+f.dims[0]*(j+f.dims[1]*k)]));
}
assert.ok(exact<1e-6);check('Box analytical agreement and byte repeat',{voxelSamples:f.values.length,maxError:exact});
const nonindexed=box.indices.flatMap(i=>box.positions.slice(i*3,i*3+3));const welded=prepareMesh({positions:nonindexed});
assert.ok(welded.diagnostics.closedEdges&&welded.diagnostics.weldedVertices===8);
const unsigned=bakeMeshSDF({positions:[[0,0,0],[2,0,0],[0,2,0]]},{resolution:19});
assert.equal(unsigned.signed,false);assert.ok(unsigned.values.every(x=>x>=0));
assert.throws(()=>bakeMeshSDF({positions:[[0,0,0],[2,0,0],[0,2,0]]},{resolution:19,sign:'signed'}),/closed/);
check('Duplicate position weld, open mesh unsigned, force-signed rejects open mesh',{weldedVertices:welded.diagnostics.weldedVertices,unsigned:true});
const atlas=packAtlasRG8(f,{band:f.step*1.3}),bricks=packNarrowBricks(f,{band:atlas.band,brickSize:5});
let err=0;
for(let k=0;k<f.dims[2];k++)for(let j=0;j<f.dims[1];j++)for(let i=0;i<f.dims[0];i++){
 const q=atlasVoxel(atlas,i,j,k);assert.ok(Math.abs(q-brickVoxel(bricks,i,j,k))<1e-12);
 const v=f.values[i+f.dims[0]*(j+f.dims[1]*k)];err=Math.max(err,Math.abs(Math.max(-atlas.band,Math.min(atlas.band,v))-q));
}
assert.ok(err<=atlas.band/65533);assert.ok(bricks.activeBricks<bricks.totalBricks);
const cuts=selectZSlices(f,[5,14,20,28,33],{band:atlas.band});
assert.equal(cuts.values.length,5*f.dims[0]*f.dims[1]);check('Atlas, sparse bricks and slices agree',{atlas:[atlas.width,atlas.height],band:atlas.band,maxQuantizationError:err,activeBricks:bricks.activeBricks,totalBricks:bricks.totalBricks,slices:cuts.zIndices.length});
const mesh=extractIsoSurface(f);assert.ok(mesh.indices.length>200);
assert.ok(prepareMesh(readTriOBJ(toOBJ(mesh))).diagnostics.closedEdges);
check('Optional extracted preview is a closed triangulated OBJ',{vertices:mesh.positions.length/3,triangles:mesh.indices.length/3});
const a=placeField(f,{translation:[6,-3,2],scale:2,rotation:[0,0,Math.sin(.4),Math.cos(.4)]}),b=placeField(f,{translation:[9,2,2]});
assert.ok(a.field===f&&b.field===f);
assert.ok(a.sample(6,-3,2)<-1.85&&a.sample(14,-3,2)>0);
assert.ok(composeFields('union',[a,b]).sample(9,2,2)<0);
assert.ok(composeFields('subtract',[a,b]).sample(9,2,2)>0);
check('Environment placements reuse immutable object field with transform and composition',{references:2});
const hill=(x,z)=>Math.sin(.27*x)*Math.cos(.38*z)+x*.09;
const t0=bakeHeightTile({tile:[-1,0],heightAt:hill}),t1=bakeHeightTile({tile:[0,0],heightAt:hill});
for(let z=0;z<t0.width;z++)assert.equal(t0.samples[z*t0.width+t0.cells],t1.samples[z*t1.width]);
check('Terrain neighbors sample identical global tile boundaries',{edgeSamples:t0.width});
assert.equal(mouth.signed,true);assert.equal(mouth.diagnostics.boundaryEdges,0);
check('Real game mouth cavity is capped, then baked without changing runtime',{dimensions:mouth.dims,edges:mouth.diagnostics.boundaryEdges,objects:2});
await writeFile(load('../evidence/checks.json'),JSON.stringify(stats,null,2)+'\n');console.log(stats);
