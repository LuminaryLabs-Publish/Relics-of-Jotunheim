import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCampPlan,campTransition,RELICS} from '../src/settlement-kit/camp-plan.js';
import {createStructureKit,buildingContact} from '../src/settlement-kit/architecture-kit.js';
import {createRelicEffectKit} from '../src/settlement-kit/relic-effects-kit.js';
test('camp factory repeats exactly from the same seed and its full decision graph is reachable',()=>{
 const a=createCampPlan(),b=createCampPlan(1);
 assert.deepEqual(a,createCampPlan());assert.notEqual(a.sites[0].rise,b.sites[0].rise);
 const visited=new Set(['arrival']),queue=['arrival'];
 while(queue.length)for(const e of a.decision.nodes[queue.shift()].edges){
  assert.ok(a.decision.nodes[e.to]);if(!visited.has(e.to)){visited.add(e.to);queue.push(e.to);}
 }
 assert.equal(visited.size,11);
 for(const person of a.residents)for(const relic of Object.keys(RELICS)){
  const n=campTransition(a.decision,'arrival','talk:'+person.id);
  const r=campTransition(a.decision,n,'bind:'+relic);
  assert.equal(campTransition(a.decision,r,'cast'),'cast:'+relic);
 }
 assert.equal(campTransition(a.decision,'arrival','cast'),'arrival');
});
test('cabin façades/collision and open workshop are composed from reusable timber',()=>{
 const plan=createCampPlan();
 for(const spec of plan.sites){
  const m=createStructureKit(spec);
  assert.ok(m.children.length>=4&&m.children.length<=6);
  for(const child of m.children){
   const att=child.geometry.getAttribute('position');assert.ok(att.count>=168);
   assert.ok(att.array.every(Number.isFinite));
  }
 }
 const c=plan.sites[0],inside={x:c.x+c.w/2,z:c.z,y:0},previous={x:c.x+c.w/2+.29,z:c.z,y:0};
 const corrected=buildingContact(plan.sites,inside,{x:-3,y:0,z:0},previous);
 assert.equal(corrected.velocity.x,0);assert.ok(corrected.position.x>inside.x);
 const p={x:0,y:0,z:-5};
 assert.equal(buildingContact(plan.sites,p,{x:0,y:0,z:-3},p).position,p);
});
test('each relic effect has distinct generated geometry and expires',()=>{
 const root=new T.Group(),fx=createRelicEffectKit(root),first=[];
 for(const r of Object.values(RELICS)){
  fx.cast(r,{x:0,y:0,z:0,heading:0});fx.tick(.6);
  assert.equal(fx.active(),r.shape);
  const p=root.children[0].geometry.getAttribute('position').array;
  assert.ok(p.every(Number.isFinite));first.push(p.slice(0,21).join(','));
  fx.tick(2);assert.equal(fx.active(),null);assert.ok(root.children.every(c=>!c.visible));
 }
 assert.equal(new Set(first).size,3);
});
test('cabin and workshop envelopes leave all six authored starting routes clear',async()=>{
 const fs=await import('node:fs/promises'),region=JSON.parse(await fs.readFile('public/expedition/content.json','utf8')).regions[0];
 const plan=createCampPlan();
 for(const b of plan.sites)for(const [i,r] of region.routes.entries())for(let j=1;j<r.points.length;j++){
  const a=r.points[j-1],p=r.points[j];
  for(let k=0;k<=12;k++){
   const x=a[0]+(p[0]-a[0])*k/12,z=a[2]+(p[2]-a[2])*k/12;
   const buffer=Math.hypot(Math.max(0,Math.abs(x-b.x)-b.w*.5),Math.max(0,Math.abs(z-b.z)-b.d*.5));
   assert.ok(buffer>=r.width+.31,b.id+' overlaps route '+i+' at '+x+','+z+': '+buffer);
  }
 }
});
