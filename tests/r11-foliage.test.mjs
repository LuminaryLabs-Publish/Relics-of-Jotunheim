import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {chooseFoliageTier,foliageProfile,foliageGeometry,mountBatchedFoliage,standTraits,applyFoliagePose,triangleCount} from '../src/r11-foliage-kit.js';
import {trailEdge,thicketTravel} from '../src/thicket-placement-kit.js';
import {thicketMaterial} from '../src/thicket-mesh-kit.js';
const layouts=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
const regions=JSON.parse(fs.readFileSync('public/expedition/content.json')).regions;

test('three real LODs per recipe and per form retain bounded finite meshes',()=>{
 for(const [kind,count,max,target] of [['tree',10,1.16,[2158,1318,526]],['shrub',15,.83,[576,360,144]]]){
  for(let i=0;i<count;i++) for(let f=0;f<3;f++){
   const levels=[0,1,2].map(t=>foliageGeometry(kind,i,t,f));
   assert.deepEqual(levels.map(triangleCount),target);
   for(const g of levels){
    assert(g.attributes.position.array.every(Number.isFinite));
    assert(g.attributes.normal.array.every(Number.isFinite));
    for(let j=0;j<g.attributes.position.count;j++){
     assert(Math.hypot(g.attributes.position.getX(j),g.attributes.position.getZ(j))<max+.00001);
    }
   }
  }
 }
});
test('stand profiles preserve exact pivots and all authored horizontal safety radii',()=>{
 const obj=new T.Object3D(),q=new T.Vector3();
 let total=0,validForms=new Set(),scales=[],deltas=[],bandDistances=[];
 for(const r of regions){
  const layout=layouts[r.id],travel=thicketTravel(r,layout),rows=[...layout.trees,...layout.shrubs];
  for(const row of rows){
   const t=standTraits(row);
   assert.deepEqual(t,standTraits(row));
   validForms.add(t.form);scales.push(t.height);deltas.push(Math.hypot(t.leanX,t.leanZ));
   assert(trailEdge(row.x,row.z,r.routes)>row.radius);
   const matrix=applyFoliagePose(obj,row,t);
   q.set(0,0,0).applyMatrix4(matrix);assert.deepEqual(q.toArray(),[row.x,row.y,row.z]);
   if(total%7===0)for(let i=0;i<3;i++){
    const P=foliageGeometry(row.kind,row.recipe,i,t.form).attributes.position;
    for(let j=0;j<P.count;j++){
     q.fromBufferAttribute(P,j).applyMatrix4(matrix);
     assert(Math.hypot(q.x-row.x,q.z-row.z)<=row.radius+.00001);
    }
   }
   const neighbor=standTraits({...row,x:row.x+.8,z:row.z-.7}),distant=standTraits({...row,x:row.x+48,z:row.z-54});
   bandDistances.push([Math.abs(t.height-neighbor.height),Math.abs(t.height-distant.height)]);
   assert(travel(row.x,row.z)>=.149);
   total++;
  }
 }
 assert.equal(total,10272);
 assert.deepEqual([...validForms].sort(),[0,1,2]);
 assert(Math.max(...scales)-Math.min(...scales)>.2);
 assert(Math.max(...deltas)>.01);
 const [nearDiff,farDiff]=bandDistances.reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]);
 assert(nearDiff*2<farDiff);
});
test('all profiles honor budgets; usable tiers, cutoffs, and camera moves do not move plants',()=>{
 const rows=Object.values(layouts).flatMap(p=>[...p.trees,...p.shrubs]);
 const p=foliageProfile(5);
 assert.deepEqual([21,26,29,30,31].map(d=>chooseFoliageTier(d,0,p)),[0,0,0,0,1]);
 assert.deepEqual([20,19.99,21,24].map(d=>chooseFoliageTier(d,1,p)),[1,0,1,1]);
 assert.equal(chooseFoliageTier(161,0,p),3);assert.equal(chooseFoliageTier(2,3,p),0);
 for(let pass=1;pass<=5;pass++){
  const root=new T.Group(),material=thicketMaterial();
  const batch=mountBatchedFoliage(root,rows,material,pass);batch.view(0,0);
  const s=batch.stats;
  assert(s.maxPerBatch<=foliageProfile(pass).cap);
  assert.equal(s.tiers.reduce((a,b)=>a+b),rows.length);
  assert.equal(s.tiers[1]>0,pass>=3);
  assert.equal(s.drawBatches,root.children[0].children.length);
  let submitted=0;
  for(const mesh of root.children[0].children){
   assert(mesh.boundingSphere.radius>0);
   submitted+=mesh.geometry.index.count/3*mesh.count;
  }
  assert.equal(submitted,s.submittedTriangles);
  const bundle=new T.Matrix4();const inst=root.children[0].children[0]; inst.getMatrixAt(0,bundle);
  const revision=inst.instanceMatrix.version;batch.view(.001,.001);
  assert.equal(inst.instanceMatrix.version,revision);
  assert.equal(batch.stats.rebuilds,s.rebuilds);assert.equal(batch.stats.uploadsTotal,s.uploadsTotal);assert.equal(batch.stats.writesTotal,s.writesTotal);
  const pose=new T.Vector3().setFromMatrixPosition(bundle);
  assert(rows.some(row=>Math.hypot(pose.x-row.x,pose.y-row.y,pose.z-row.z)<.00001));
  batch.view(1000,-1000);assert.equal(batch.stats.drawBatches,0);
  batch.view(0,0);
  assert.equal(batch.stats.tiers.reduce((a,b)=>a+b),rows.length);
  // Re-entry wears the opposite side of the hysteresis band until the view moves inward.
  const {rebuilds,uploadsTotal,writesTotal,instanceWrites,...spatial}=batch.stats,{rebuilds:initialBuilds,uploadsTotal:initialUploads,writesTotal:initialWrites,instanceWrites:initialInstanceWrites,...initialSpatial}=s;
  assert.equal(rebuilds,initialBuilds+2);
  assert.equal(uploadsTotal,initialUploads+batch.stats.pageUploads);
  assert.ok(writesTotal>=initialWrites+instanceWrites);assert.ok(initialInstanceWrites>0);
  if(pass<4)assert.deepEqual(spatial,initialSpatial);
  else assert(batch.stats.submittedTriangles<=s.submittedTriangles);
  batch.dispose();assert.equal(root.children.length,0);material.dispose();
 }
});
