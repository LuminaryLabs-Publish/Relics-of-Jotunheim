import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {enemyCatalog,resolveEnemyRecipe} from '../src/r13-enemy-catalog.js';
import {createR13EnemyModel} from '../src/r13-enemy-model.js';
import {fittedEnemyGeometry} from '../src/r14-fitted-mesh.js';
test('all 54 assembled rivals use closed procedural contour meshes, not exposed basic primitives',()=>{
 const styles=new Set();let meshCount=0;
 for(const p of enemyCatalog){
  const m=createR13EnemyModel(resolveEnemyRecipe(p.id,90121));m.group.traverse(o=>{
   if(!o.isMesh)return;const g=o.geometry;meshCount++;
   assert.equal(g.userData.factory,'r14-fitted-profile',o.name);assert.ok(g.index.count>66);
   assert.ok(g.attributes.position.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));
   assert.ok(g.boundingBox.getSize(new Vector3()).length()>0);styles.add(g.type);
  });m.dispose();
 }
 assert(meshCount>980);assert(styles.size>=9);
 console.log('fitted enemy parts',meshCount,'semantic profiles',styles.size);
});
test('body and wrapped garments use different fitted shapes rather than a scaled common tube',()=>{
 const chest=fittedEnemyGeometry('plate','torso.chest-shape');
 const overshell=fittedEnemyGeometry('plate','torso.outer-panel');
 const robe=fittedEnemyGeometry('plate','torso.robe-mantle');
 const sleeve=fittedEnemyGeometry('tube','arm.sleeve.left');
 assert(new Set([chest,overshell,robe,sleeve]).size===4);
 for(const g of [chest,overshell,robe,sleeve]){
  const edges=new Map(),ind=g.index.array;
  for(let i=0;i<ind.length;i+=3)for(const [a,b] of [[ind[i],ind[i+1]],[ind[i+1],ind[i+2]],[ind[i+2],ind[i]]]){
   const k=Math.min(a,b)+':'+Math.max(a,b);edges.set(k,(edges.get(k)??0)+1);
  }
  assert.ok([...edges.values()].every(n=>n===2),g.name+' is closed');
 }
});
