import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {createR13EnemyModel,describeR13EnemyModel} from '../src/r13-enemy-model.js';

import {enemyCatalog,resolveEnemyRecipe} from '../src/r13-enemy-catalog.js';

const profile=(id,stance,extra={})=>({id,seed:3401,body:{stance,height:1.85,width:1.09,bulk:1.03,head:'human',...extra},clothing:{head:'horned helm',torso:'chain cuirass',shoulder:'fur mantle',waist:'kilt',legs:'greaves',hand:'gauntlets'},equipment:{weapon:'rune axe',offhand:'kite shield'}});
function metrics(model){
 const list=[];
 model.group.traverse(o=>{if(o.isMesh)list.push({type:o.geometry.type,s:o.scale.toArray(),p:o.position.toArray(),r:o.rotation.toArray().slice(0,3)});});
 return list;
}

test('model recipe is deterministic, seed-varying and does not mutate catalog input',()=>{
 const p=profile('frost-hunter','biped'),original=structuredClone(p);
 const a=describeR13EnemyModel(p),b=describeR13EnemyModel(p),c=describeR13EnemyModel({...p,seed:p.seed+1});
 assert.deepEqual(a,b);assert.deepEqual(p,original);assert.notEqual(a.shape,c.shape);
 assert.equal(a.width,1.09);assert.equal(describeR13EnemyModel({...p,body:{...p.body,width:.64}}).width,.64);
 assert.equal(a.equipment.offhand,'kite shield');assert.equal(a.clothing.head,'horned helm');
});
test('six model forms are grounded, finite and procedurally clothed within a draw budget',()=>{
 const forms=new Set();
 for(const p of [
  profile('woodwalker','biped'),profile('warlord','heavy',{height:2.6}),profile('runekeeper','caster'),profile('pinehound','quadruped',{height:1.28,head:'wolf'}),
  profile('veil spirit','spirit',{head:'skull'}),profile('stone construct','biped',{head:'skull'})
 ]){
  const model=createR13EnemyModel(p);
  forms.add(model.description.form);
  const bounds=new Box3().setFromObject(model.group),size=bounds.getSize(new Vector3()),meshes=metrics(model);
  assert.ok(size.toArray().every(v=>Number.isFinite(v)&&v>.21),p.id);
  assert.ok(size.y>=p.body.height*.72&&size.y<=p.body.height*1.45,p.id);
  assert.ok(bounds.min.y>-.085,p.id+' ground overflow '+bounds.min.y);
  assert.ok(meshes.length>=12&&meshes.length<=78,p.id+' draw budget '+meshes.length);
  if(p.body.stance==='quadruped')assert.equal(model.joints.hips.length,4);
  if(p.body.stance==='spirit'){assert.equal(model.joints.hips.length,0);assert.ok(model.joints.cloak);}
  model.dispose();
 }
 assert.equal(forms.size,6);
});
test('equipment and clothing alter actual geometry, not just text or palette',()=>{
 const p=profile('rift-warrior','heavy');
 const armored=createR13EnemyModel(p);
 const plain=createR13EnemyModel({...p,clothing:Object.fromEntries(Object.keys(p.clothing).map(k=>[k,'none'])),equipment:{weapon:'none',offhand:'none'}});
 const changed=createR13EnemyModel({...p,equipment:{weapon:'war hammer',offhand:'lantern'}});
 assert.ok(metrics(armored).length>metrics(plain).length+8);
 assert.notDeepEqual(metrics(armored),metrics(changed));
 assert.ok(armored.group.getObjectByName('equipment.shield'));
 assert.ok(changed.group.getObjectByName('item.glowing-face'));
 armored.dispose();plain.dispose();changed.dispose();
});
test('simulation phase drives locomotion, telegraph, release and recoil without writing world pose',()=>{
 const m=createR13EnemyModel(profile('bridge-watcher','biped'));
 m.group.position.set(30,2.5,-40);m.group.rotation.y=1.97;
 for(let i=0;i<12;i++)m.update({dt:1/60,speed:3.1,phase:'advance'});
 assert.ok(Math.abs(m.joints.hips[0].rotation.x)>1e-4);
 m.update({dt:1/60,phase:'windup',phaseProgress:1});
 const drawn=m.joints.arms[1].rotation.x;
 m.update({dt:1/60,phase:'recovery',phaseProgress:0,hit:true});
 assert.ok(m.joints.arms[1].rotation.x<drawn-1);
 assert.deepEqual(m.group.position.toArray(),[30,2.5,-40]);assert.equal(m.group.rotation.y,1.97);
 const root=new Group();root.add(m.group);m.dispose();assert.equal(root.children.length,0);
});

test('all authored roster profiles instantiate with distinct geometry and correct anatomy stance',()=>{
 const fingerprints=new Set(),families=new Set();
 for(const record of enemyCatalog){
  const p=resolveEnemyRecipe(record.id,90121+record.region*109),model=createR13EnemyModel(p);
  const bounds=new Box3().setFromObject(model.group),meshData=metrics(model);families.add(model.description.form);
  // Includes actual local transforms and primitive geometry types; excludes
  // name, palette, IDs and semantic tags so they cannot generate false uniqueness.
  fingerprints.add(JSON.stringify(meshData));
  assert.ok(bounds.min.y>=-.09,p.id+': neutral foot clearance '+bounds.min.y);
  assert.ok(meshData.length>=12&&meshData.length<=64,p.id+': meshes '+meshData.length);
  if(p.body.stance==='heavy')assert.equal(model.description.form,'heavy',p.id);
  if(p.body.stance==='quadruped')assert.equal(model.joints.hips.length,4,p.id);
  if(p.body.stance==='spirit')assert.equal(model.joints.hips.length,0,p.id);
  model.dispose();
 }
 assert.ok(enemyCatalog.length>=50);
 assert.equal(fingerprints.size,enemyCatalog.length);
 assert.ok(families.size>=5);
});
