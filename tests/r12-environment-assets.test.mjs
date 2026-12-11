import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {mountBatchedFoliage,foliageBatchForm} from '../src/r11-foliage-kit.js';
import {thicketMaterial} from '../src/thicket-mesh-kit.js';
import {grassShoulderScale,mountGrass} from '../src/expedition-surface.js';
import {groundSite} from '../src/placement-kit.js';
import {makeSpruce} from '../src/spruce-kit.js';

const layouts=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
test('the matched Hall view retains planted counts and tiers but uses fewer batches',()=>{
 const layout=layouts['hymirs-hall'],rows=[...layout.trees,...layout.shrubs],material=thicketMaterial();
 const cases=[-23,0,15].map(x=>{
  const root=new T.Group();
  const original=mountBatchedFoliage(root,rows,material,5,{consolidate:false});original.view(x,-20);
  const candidate=mountBatchedFoliage(root,rows,material,5);candidate.view(x,-20);
  const a=original.stats,b=candidate.stats;
  assert.deepEqual(a.tiers,b.tiers);
  assert.equal(a.submittedTriangles,b.submittedTriangles);
  assert(b.drawBatches<a.drawBatches*.76);
  assert(b.maxPerBatch<=b.cap);
  for(const mesh of root.children[1].children)assert(mesh.boundingSphere.radius>0);
  original.dispose();candidate.dispose();
  return {x,z:-20,tiers:b.tiers,original:a.drawBatches,candidate:b.drawBatches,triangles:b.submittedTriangles,originalUploads:a.pageUploads,candidateUploads:b.pageUploads};
 });
 console.log('[r12 matched foliage]',JSON.stringify(cases));
 material.dispose();
});
test('batch consolidation never changes near plant geometry and keeps far width ordering',()=>{
 for(const k of ['tree','shrub']){
  for(let form=0;form<3;form++)assert.deepEqual(foliageBatchForm(k,form,0),{form,width:1});
  for(let tier=1;tier<=2;tier++){
   const list=[0,1,2].map(f=>foliageBatchForm(k,f,tier));
   assert(list.every(x=>x.form===1));
   assert(list[0].width<list[1].width&&list[2].width>list[1].width);
  }
 }
});
test('grass scales along the shoulder without moving stored anchors',()=>{
 const route={points:[[0,0,-9],[0,0,9]],width:1.5};
 const plants=[1.5,2.1,3].map(x=>({type:'tundra-fescue',x,z:0,y:1,scale:1,tint:1,yaw:0}));
 const root=new T.Group();mountGrass(root,plants,{routes:[route]});
 const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 const seen=[];
 for(let i=0;i<plants.length;i++){
  root.children[0].getMatrixAt(i,m);m.decompose(p,q,s);
  assert(Math.abs(p.x-plants[i].x)<1e-6);assert.equal(p.y,1);
  seen.push(s.y);
 }
 assert(Math.abs(seen[0]-.42)<1e-6&&seen[1]>seen[0]&&seen[1]<1&&seen[2]===1);
 assert.equal(grassShoulderScale(Infinity),1);
});
test('ground placement rejects an off-axis protrusion missed by cardinal-only sampling',()=>{
 const p={id:'sample',kind:'rock',x:20,z:20,scale:1,radius:1.3};
 const pad=p.radius*.38/Math.sqrt(2);
 const G=(x,z)=>Math.hypot(x-(20+pad),z-(20+pad))<.09?.61:0;
 const r={terrain:{lim:96},sites:[],routes:[]};
 assert.equal(groundSite(p,r,{G,trailDistance:()=>10,occupied:[]}),null);
 assert(groundSite(p,r,{G:()=>0,trailDistance:()=>10,occupied:[]}));
});
test('hero spruce has a finite measured bounding height at both tiers',()=>{
 for(const seed of [3083,8317,4149]){
  const trees=[0,1].map(lod=>makeSpruce(seed,{lod}));
  for(const t of trees){assert(t.stats.yMax>t.H*.9&&t.stats.yMin<0);}
  assert(Math.abs(trees[0].stats.yMax-trees[1].stats.yMax)<.08);
 }
});
