import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
 enemyCatalog, enemyRegions, tacticModes, enemyKitGenerators, getEnemyProfile, getEnemiesForRegion,
 enemyRecipeCount, enemySemanticTree, resolveEnemyRecipe, runEnemyKit
} from '../src/r13-enemy-catalog.js';

test('R13 has 54 authored enemy identities and all six region indexes agree with the expedition manifest',()=>{
 const {regions}=JSON.parse(fs.readFileSync(new URL('../public/expedition/content.json',import.meta.url)));
 assert.equal(enemyCatalog.length,54);
 assert.equal(new Set(enemyCatalog.map(p=>p.id)).size,54);
 assert.equal(new Set(enemyCatalog.map(p=>p.name)).size,54);
 assert.equal(new Set(enemyCatalog.map(p=>p.role)).size,54);
 assert.equal(new Set(enemyCatalog.map(p=>p.tactics.trait)).size,54);
 assert.equal(new Set(enemyCatalog.map(p=>p.tactics.telegraph)).size,54);
 assert.deepEqual(enemyRegions.map(x=>x.id),regions.map(x=>x.id));
 for(const region of enemyRegions){
  const rows=getEnemiesForRegion(region.index);
  assert.equal(rows.length,9);
  assert.deepEqual(rows,getEnemiesForRegion(region.id));
  assert.deepEqual(new Set(rows.map(p=>p.tactics.mode)),new Set(tacticModes));
  assert.equal(new Set(rows.map(p=>p.slot)).size,9);
  for(const p of rows)assert.equal(getEnemyProfile(p.id),p);
 }
 assert.equal(getEnemyProfile('bogus'),null);
 assert.deepEqual(getEnemiesForRegion(-1),[]);
});
test('every archetype is mechanically distinct before art and seed variation',()=>{
 const mechanics=new Set();
 for(const {tactics:t} of enemyCatalog){
  const {mode,preferredRange,minRange,maxRange,windup,recover,moveSpeed,strikeDamage,health,guard,strafe,retreat,burst}=t;
  assert(tacticModes.includes(mode));
  assert(0<minRange&&minRange<preferredRange&&preferredRange<maxRange&&maxRange<=7);
  assert(windup>=.18&&windup<=1.5&&recover>=.9&&recover<=2.2&&burst>0&&burst<=1);
  assert(moveSpeed>=1&&moveSpeed<=3.5&&strikeDamage>=8&&strikeDamage<=35&&health>=50&&health<=180);
  assert([guard,strafe,retreat].every(x=>x>=0&&x<=1));
  assert.equal(t.reach,maxRange);assert.equal(t.damage,strikeDamage);
  const timing=JSON.stringify([preferredRange,minRange,maxRange,windup,recover,moveSpeed,guard,strafe,retreat,burst]);
  assert(!mechanics.has(timing));mechanics.add(timing);
 }
 // Demonstrate authored combat tradeoffs across a family, not just labels.
 const bull=getEnemyProfile('salt-ridge').tactics,minder=getEnemyProfile('saddle-minder').tactics;
 assert(bull.moveSpeed>2*minder.moveSpeed);
 assert(bull.recover>minder.recover);
 assert(minder.guard>bull.guard);
 const slinger=getEnemyProfile('ice-slinger').tactics,shiver=getEnemyProfile('sable-shiver').tactics;
 assert(slinger.minRange>shiver.maxRange&&slinger.retreat>shiver.retreat);
 assert(shiver.burst>4*slinger.burst&&shiver.windup<slinger.windup);
});
test('all resolved palettes, body variants, garments and equipment satisfy the model contract',()=>{
 const models=new Set(),looks=new Set(),stances=new Set(),equipment=new Set();
 const outfitKeys=['head','torso','shoulder','waist','legs','feet','hand'];
 for(const p of enemyCatalog){
  const r=resolveEnemyRecipe(p.id,0xcafebabe);
  assert(r.id&&r.family&&Number.isInteger(r.seed));assert.equal(r.seed,0xcafebabe);
  assert(r.body.height>1&&r.body.height<2.9&&r.body.width>.6&&r.body.width<1.67&&r.body.bulk>.58&&r.body.bulk<1.8);
  assert(r.body.head&&r.body.arms&&r.body.legs);
  stances.add(r.body.stance);models.add(JSON.stringify(r.body));
  const outfit=outfitKeys.map(k=>r.clothing[k]);
  assert(outfit.every(x=>x&&typeof x==='string'));
  looks.add(JSON.stringify(outfit));equipment.add(JSON.stringify(r.equipment));
  assert.deepEqual(r.palette,r.clothing.palette);
  assert(Object.values(r.palette).every(v=>/^#[\da-f]{6}$/i.test(v)));
  assert(r.clothing.weathering>=.16&&r.clothing.weathering<=.63);
  assert(r.clothing.edgeWear>=.12&&r.clothing.edgeWear<=.74);
 }
 assert.deepEqual(stances,new Set(['biped','heavy','caster','quadruped','spirit']));
 assert.equal(models.size,54);
 assert.equal(looks.size,54);
 assert(equipment.size>=45);
});
test('all 378 separately addressed recipes execute deterministically on several seed types',()=>{
 assert.equal(Object.keys(enemyKitGenerators).length,7);
 const seen=new Set();
 for(const p of enemyCatalog){
  assert(Object.isFrozen(p)&&Object.isFrozen(p.clothing.palette));
  const v=resolveEnemyRecipe(p.id,1);
  assert.deepEqual(v,resolveEnemyRecipe(p.id,1));
  const next=resolveEnemyRecipe(p.id,2);
  assert.notDeepEqual(v.body,next.body);
  assert.deepEqual(v.tactics,next.tactics);
  assert.notEqual(resolveEnemyRecipe(p.id,'replay').seed,resolveEnemyRecipe(p.id,'compare').seed);
  for(const [kind,id] of Object.entries(p.kitIds)){
   assert(!seen.has(id));seen.add(id);
   const recipe=runEnemyKit(id,1);
   assert.equal(recipe.profileId,p.id);assert.equal(recipe.kind,kind);
   assert.deepEqual(recipe.output,v[kind]);
   assert.deepEqual(recipe,runEnemyKit(id,1));
  }
 }
 assert.equal(seen.size,enemyRecipeCount);
 assert.equal(seen.size,378);
 assert.equal(runEnemyKit('r13/no-such-kit',1),null);
});
test('each named taxonomy path reaches a concrete seventh-level review check without inventing algorithm count',()=>{
 assert(enemySemanticTree.name&&Object.isFrozen(enemySemanticTree));
 const seen=new Set();
 let leaves=0;
 for(const domain of enemySemanticTree.domains)
  for(const a of domain.archetypes)
   for(const k of a.kits){
    assert(!seen.has(k.id));seen.add(k.id);
    assert.equal(runEnemyKit(k.id).profileId,a.id);
    for(const c of k.components)
     for(const v of c.variants)
      for(const l of v.leaves){assert(l.name.includes(v.name));leaves++;}
   }
 assert.equal(seen.size,378);
 assert(leaves>=1400);
});
