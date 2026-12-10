import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {clipEdge,makeWarmCache,planPatches,streamStages} from '../src/r11-stream-policy.js';
import {createR9Stream} from '../src/r9-world-stream.js';
const region=JSON.parse(readFileSync('public/expedition/content.json','utf8')).regions[0];
const seed=90121,ground=(x,z)=>.004*x+.009*z;
function create(streamPass){const root=new T.Group();return {root,kit:createR9Stream({root,region,authoredHeight:ground,seed,pass:10,streamPass})};}
test('R11-01 puts independent dense lattice normals on vertices and rejects all-dry water triangles',()=>{
 const {kit}=create(1);kit.update(0,-130,{eager:true});
 const metrics=kit.stats();
 assert.equal(metrics.stage,1);assert.ok(metrics.latticeMisses>0);
 assert.ok(metrics.waterTriangles>0&&metrics.waterTriangles<metrics.resident*32*32*2*.5);
 assert.equal(metrics.warm.limit,0);kit.dispose();
});
test('R11-02 canonical shoreline interpolation does not depend on endpoint winding',()=>{
 const A={x:48,z:1.5,water:6.0123121327,top:4.222222234,m:.034570021};
 const B={x:48,z:3,water:6.0291322,top:6.4023423,m:-.89843001};
 assert.deepEqual(clipEdge(A,B,'m'),clipEdge(B,A,'m'));
 const {kit,root}=create(2);kit.update(0,-165,{eager:true});
 const water=root.getObjectByName('R9 river water');
 assert.equal(water.geometry.attributes.riverDepth.count,water.geometry.attributes.position.count);
 assert.ok(water.geometry.attributes.riverDepth.array.every(v=>v>=0));
 kit.dispose();
});
test('R11-03 bounded warm cache, clean GPU disposal and deterministic reacquisition',()=>{
 const q=makeWarmCache(2);q.put('a',1);q.put('b',2);assert.equal(q.get('a'),1);q.put('c',3);assert.equal(q.get('b'),undefined);
 assert.deepEqual(q.stats(),{hits:1,misses:1,evicted:1,size:2,limit:2});
 const {kit}=create(3);kit.update(0,-130,{eager:true});
 const find=()=>kit.cameraMeshes().find(o=>o.parent.name==='R9 patch -2:-3'&&o.name!=='R9 ford bridge');
 const first=find();assert.ok(first);
 const pixels=[...first.geometry.attributes.position.array];let disposed=0;first.geometry.addEventListener('dispose',()=>disposed++);
 kit.update(49,-130,{eager:true});assert.equal(disposed,1);
 kit.update(0,-130,{eager:true});const next=find();assert.ok(next);assert.notEqual(first,next);
 assert.deepEqual([...next.geometry.attributes.position.array],pixels);
 const stats=kit.stats();assert.ok(stats.warm.hits>=1);assert.ok(stats.warm.size<=8);assert.ok(stats.resident<=25);
 kit.dispose();assert.equal(kit.stats().warm.size,0);
});
test('R11-04 directional predictive priority preserves current tile and resident ring',()=>{
 const opts={ix:5,iz:5,radius:2,skip:()=>false,has:()=>false,x:280,z:263,size:48,directional:true};
 const forward=planPatches({...opts,dx:1,dz:0}),reverse=planPatches({...opts,dx:-1,dz:0});
 assert.equal(forward.allowed.size,25);assert.deepEqual(forward.allowed,reverse.allowed);
 assert.deepEqual(forward.work.slice(0,2).map(({cx,cz})=>[cx,cz]),[[5,5],[6,5]]);
 assert.deepEqual(reverse.work.slice(0,2).map(({cx,cz})=>[cx,cz]),[[5,5],[4,5]]);
});
test('R11-05 fixed-capacity near/far foliage rebatches while carrying terrain ownership',()=>{
 const {kit,root}=create(5);kit.update(200,-400,{eager:true});
 const t=root.getObjectByName('R9 patch 6:-9'),first=t.getObjectByName('R11 wilderness foliage tier 2');assert.ok(first);
 kit.update(245,-400,{eager:true});
 assert.equal(root.getObjectByName('R9 patch 6:-9'),t);
 assert.ok(t.getObjectByName('R11 wilderness foliage tier 0'));assert.equal(first.parent,null);
 assert.ok(kit.stats().rebatches>kit.stats().loaded);assert.equal(streamStages.length,5);
 kit.dispose();assert.equal(root.children.length,0);
});
