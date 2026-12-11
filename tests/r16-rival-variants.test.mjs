import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {enemyCatalog,resolveEnemyRecipe} from '../src/r13-enemy-catalog.js';
import {createR13EnemyModel,describeR13EnemyModel} from '../src/r13-enemy-model.js';
import {rivalVariantSeed} from '../src/r16-rival-variant.js';
import {fingerprintRival} from '../factory-roJ/r16-rival-fingerprint.mjs';

const baseline=JSON.parse(fs.readFileSync(new URL('./fixtures/r15-rival-default-hashes.json',import.meta.url)));
const authored=enemyCatalog.filter(p=>p.id!=='brine-crawler');
const recipe=p=>resolveEnemyRecipe(p.id,baseline.seed);
const portable=new Map(baseline.portable.rows.map(row=>[row.id,row]));
const shippingRuntime=process.version===baseline.portable.rawReferenceRuntime;
const war={time:1.4,speed:2.4,phase:'strike',phaseProgress:.47,dt:.026};
const checkGeometry=new WeakSet();
function receipt(m){
 const {group,description:d,joints}=m;
 group.updateMatrixWorld(true);
 const meshes=[],parts=[];
 const box=new T.Box3();
 group.traverse(n=>{
  assert(n.matrixWorld.elements.every(Number.isFinite));
  if(!n.isMesh)return;
  const g=n.geometry,mat=n.material;
  if(!checkGeometry.has(g)){
   assert(g.attributes.position.count>0&&g.attributes.position.array.every(Number.isFinite));
   assert(g.attributes.normal.array.every(Number.isFinite));
   checkGeometry.add(g);
  }
  assert([mat.roughness,mat.metalness,...mat.color.toArray()].every(Number.isFinite));
  assert(mat.roughness>=.24&&mat.roughness<=.98);
  assert(mat.metalness>=0&&mat.metalness<=.52);
  meshes.push(g);
  parts.push(n.name);
 });
 box.setFromObject(group);
 const envelope=box.getSize(new T.Vector3());
 assert(envelope.toArray().every(n=>Number.isFinite(n)&&n>0&&n<5.5));
 assert.equal(joints.hips.length,d.form==='beast'?4:d.form==='spirit'?0:2);
 assert(joints.head?.children.length>=4);
 for(const [i,grip] of joints.grips.entries())assert(grip.parent===joints.elbows[i]&&grip.parent.parent===joints.arms[i]);
 return {form:d.form,meshes,parts,envelope};
}
test('zero or omitted variant reproduces every R15 rival fingerprint in idle and strike',()=>{
 assert.equal(baseline.rows.length,53);
 for(const {id,idle,strike} of baseline.rows){
  const rs=resolveEnemyRecipe(id,baseline.seed),base=createR13EnemyModel(rs),zero=createR13EnemyModel(rs,{variantSeed:0});
  const canonical=portable.get(id);
  assert.ok(canonical,id+' portable fixture missing');
  assert.equal(fingerprintRival(base,{portable:true}),canonical.idle,id);
  assert.equal(fingerprintRival(zero,{portable:true}),canonical.idle,id);
  assert.equal(fingerprintRival(base),fingerprintRival(zero),id+' runtime-exact idle');
  if(shippingRuntime)assert.equal(fingerprintRival(base),idle,id+' original raw idle');
  base.update(war);zero.update(war);
  assert.equal(fingerprintRival(base,{portable:true}),canonical.strike,id);
  assert.equal(fingerprintRival(zero,{portable:true}),canonical.strike,id);
  assert.equal(fingerprintRival(base),fingerprintRival(zero),id+' runtime-exact strike');
  if(shippingRuntime)assert.equal(fingerprintRival(base),strike,id+' original raw strike');
  assert(!base.description.variantSeed&&!zero.description.variantSeed);
  base.dispose();zero.dispose();
 }
});
test('all 53 non-Brine identities build 100 deterministic distinct geometries and material fits',()=>{
 const ledger=[];
 for(const r of authored){
  const rs=recipe(r), b=describeR13EnemyModel(rs),main=new Set(),shapes=new Set();
  let meshesTotal=0,minH=Infinity,maxH=-Infinity;
  for(let i=1;i<=100;i++){
   const model=createR13EnemyModel(rs,{variantSeed:i});
   const row=receipt(model),d=model.description;
   assert.equal(d.variantSeed,i);
   assert.equal(d.id,b.id);assert.equal(d.form,b.form);assert.deepEqual(d.equipment,b.equipment);assert.deepEqual(d.clothing,b.clothing);
   assert(Math.abs(d.height/b.height-1)<=.052);
   assert(Math.abs(d.width/b.width-1)<=.084);
   assert(Math.abs(d.bulk/b.bulk-1)<=.100);
   model.update(war);model.group.updateMatrixWorld(true);
   const digest=fingerprintRival(model);
   assert(!main.has(digest),d.id);main.add(digest);
   shapes.add(row.envelope.toArray().map(x=>x.toFixed(5)).join('|'));
   meshesTotal+=row.meshes.length;
   minH=Math.min(minH,d.height);maxH=Math.max(maxH,d.height);
   if(i===53){
    const seedAgain=createR13EnemyModel(rs,{variantSeed:i});seedAgain.update(war);
    assert.equal(fingerprintRival(seedAgain),digest);
    seedAgain.dispose();
   }
   model.dispose();
  }
  assert.equal(shapes.size,100,r.id+' spatial envelopes');
  ledger.push({id:r.id,form:b.form,variants:main.size,distinctEnvelopes:shapes.size,meshesChecked:meshesTotal,heights:[minH,maxH].map(n=>+n.toFixed(4))});
 }
 assert.equal(ledger.length,53);
 if(process.env.R16_RIVAL_RECEIPT)fs.writeFileSync(process.env.R16_RIVAL_RECEIPT,JSON.stringify({
  archetypes:ledger.length,variants:ledger.reduce((a,x)=>a+x.variants,0),meshesChecked:ledger.reduce((a,x)=>a+x.meshesChecked,0),allFinite:true,ledger
 },null,2)+'\n');
});
test('seed thread supports stable words and leaves Brine geometry to its dedicated pipeline',()=>{
 assert.equal(rivalVariantSeed('00'),0);
 assert.equal(rivalVariantSeed(),0);
 assert.equal(rivalVariantSeed(4294967297),1);
 assert.equal(rivalVariantSeed('spruce'),rivalVariantSeed('spruce'));
 assert.notEqual(rivalVariantSeed('spruce'),rivalVariantSeed('ash'));
 const rs=resolveEnemyRecipe('brine-crawler',131313), d=describeR13EnemyModel(rs,{variantSeed:91});
 assert.equal(d.variantSeed,91);assert.equal(d.variant,undefined);
 const e=describeR13EnemyModel(rs);delete d.variantSeed;
 assert.deepEqual(d,e);
});
