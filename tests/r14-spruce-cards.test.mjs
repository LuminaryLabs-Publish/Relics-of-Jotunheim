import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {loadSpruceCards,makeSpruceCardPack,spruceCardBatch,spruceCardTriangles,spruceCardFullness} from '../src/r14-spruce-cards.js';
import {mountBatchedFoliage} from '../src/r11-foliage-kit.js';
import {thicketMaterial} from '../src/thicket-mesh-kit.js';
const read=path=>fs.readFileSync(new URL(path,import.meta.url));
const manifest=JSON.parse(read('../public/expedition/spruce-cards/r14-spruce-cards.json'));
const atlas=read('../public/expedition/spruce-cards/r14-spruce-cards.png');
const treeRows=JSON.parse(read('../public/expedition/r8-thicket.json'))['hymirs-hall'];
function pack(){return makeSpruceCardPack(manifest,new T.DataTexture(new Uint8Array(4*manifest.width*manifest.height),manifest.width,manifest.height));}

test('all 26 committed mask tiles came from baked meshes, with unique alpha and stable checksums',async()=>{
 assert.equal(createHash('sha256').update(atlas).digest('hex'),manifest.pngSHA256);
 assert.equal(atlas.readUInt32BE(16),manifest.width);assert.equal(atlas.readUInt32BE(20),manifest.height);
 assert.equal(atlas[25],6,'true-color PNG with an alpha channel');
 assert.equal(manifest.entries.length,13);assert.equal(manifest.views,26);
 const slots=new Set(),masks=new Set(),sources=new Set();
 for(const e of manifest.entries){
  assert(e.source.startsWith('foliageGeometry(')||e.source.startsWith('makeSpruce('));
  assert(!sources.has(e.meshHash));sources.add(e.meshHash);
  assert.deepEqual(e.views.map(v=>v.yaw),[0,Math.PI/2]);
  for(const v of e.views){
   const key=v.x+':'+v.y;
   assert(!slots.has(key));slots.add(key);
   assert(!masks.has(v.alphaSHA256));masks.add(v.alphaSHA256);
   assert(v.opaquePixels>480&&v.opaquePixels<v.size*v.size*.86);
   assert(v.sourceTriangles>=1318&&v.size===128&&v.x+v.size<=manifest.width&&v.y+v.size<=manifest.height);
  }
 }
 assert.equal(masks.size,26);
 assert.equal(await loadSpruceCards(),null,'server/headless simulation uses non-browser fallback');
});
test('a card plant is four triangles on two fixed planes with depth-writing alpha test',()=>{
 const p=pack();
 for(const [key,c] of p.entries){
  const g=c.geometry;
  assert.equal(g.index.count/3,spruceCardTriangles);assert.equal(g.attributes.position.count,8);
  assert.equal(g.userData.bakeId,key);assert.equal(g.userData.fullness,spruceCardFullness);
  assert(g.attributes.uv.array.every(t=>t>=0&&t<=1));
  assert(g.attributes.position.array.every(Number.isFinite));
  const a=new T.Vector3().fromBufferAttribute(g.attributes.normal,0);
  const b=new T.Vector3().fromBufferAttribute(g.attributes.normal,4);
  assert(Math.abs(a.dot(b))<1e-6,'orthogonal normals');
  assert(Math.abs(g.boundingBox.max.x-c.entry.views[0].halfWidth*spruceCardFullness)<1e-6);
  assert(c.material===p.material);
 }
 assert(p.material.depthWrite&&!p.material.transparent&&p.material.alphaTest>0&&p.material.side===T.DoubleSide&&p.material.fog);
 assert(spruceCardBatch(p,7));assert(!spruceCardBatch(p,78));assert(spruceCardBatch(p,3083,'hero'));
});
test('authored Hall far spruces use 4 triangles while near, mid, shrub, totals, transforms and batch ceiling stay fixed',()=>{
 const rows=[...treeRows.trees,...treeRows.shrubs],mat=thicketMaterial();
 const off=new T.Group(),on=new T.Group();
 const old=mountBatchedFoliage(off,rows,mat,5);
 const next=mountBatchedFoliage(on,rows,mat,5,{cards:pack()});
 for(const [x,z] of [[-23,-20],[0,0],[18,-20]]){
  old.view(x,z);next.view(x,z);
  assert.deepEqual(next.stats.tiers,old.stats.tiers);
  assert.equal(next.stats.drawBatches,old.stats.drawBatches);
  assert(next.stats.maxPerBatch<=next.stats.cap);
  const oldMeshes=off.children[0].children,nextMeshes=on.children[0].children;
  assert.equal(oldMeshes.length,nextMeshes.length);
  let count=0;
  for(const [i,mesh] of nextMeshes.entries()){
   const before=oldMeshes[i];
   assert.equal(mesh.count,before.count);
   assert.deepEqual(mesh.instanceMatrix.array,before.instanceMatrix.array,'existing tree pose unchanged');
   if(!mesh.geometry.userData.r14SpruceCard){assert.equal(mesh.geometry,before.geometry);continue;}
   assert.equal(before.geometry.index.count/3,526);
   assert(!mesh.castShadow);
   count+=mesh.count;
  }
  assert.equal(count,next.stats.spruceCards);assert(count>200);
  assert.equal(next.stats.spruceCardTriangles,count*4);
  assert.equal(old.stats.submittedTriangles-next.stats.submittedTriangles,count*(526-4));
  console.log(JSON.stringify({observer:[x,z],cards:count,prior:old.stats.submittedTriangles,current:next.stats.submittedTriangles,batches:next.stats.drawBatches}));
 }
 old.dispose();next.dispose();
});
