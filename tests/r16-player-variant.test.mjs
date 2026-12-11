import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {ANATOMY,createAnatomicalSurface} from '../src/animation/anatomical-surface.js';
import {createAnatomicalPose} from '../src/animation/anatomical-pose.js';
import {createArticulatedFighter} from '../src/animation/articulated-fighter.js';
import {createR16PlayerSurface,describeR16Player,projectR16PlayerLandmark} from '../src/animation/r16-player-variant.js';

const h=(arr)=>createHash('sha256').update(Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)).digest('hex');
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
test('unseeded fighter retains the exact geometry, uniforms and rest joints',()=>{
 const base=createAnatomicalSurface(),unit=createArticulatedFighter();
 assert.equal(unit.playerVariant,null);
 for(const seed of [0,'0']){const original=createArticulatedFighter({seed});assert.equal(original.playerVariant,null);assert.deepEqual(original.mesh.geometry.getAttribute('position').array,unit.mesh.geometry.getAttribute('position').array);}
 for(const [name,arr] of [['position',base.positions],['normal',base.normals],['color',base.colors]])
  assert.deepEqual(unit.mesh.geometry.getAttribute(name).array,Float32Array.from(arr));
 for(const b of base.bones)assert.deepEqual(unit.bones.get(b.name).position.toArray(),b.position);
});
test('100 seeds preserve continuous topology/clothes, rig bounds and grounded symmetry while varying anatomy',()=>{
 const base=createAnatomicalSurface(),fingerprints=new Set();let shapeMin=Infinity,shapeMax=-Infinity;
 const lowest=base.positions.reduce((m,y,i)=>i%3===1?Math.min(y,m):m,Infinity);
 const baseline=h(Float32Array.from(base.positions));
 for(let seed=1000;seed<1100;seed++){
  const s=createR16PlayerSurface(seed,base),{variant}=s;shapeMin=Math.min(shapeMin,variant.height);shapeMax=Math.max(shapeMax,variant.height);
  assert.notEqual(h(s.positions),baseline);
  fingerprints.add(h(s.positions));
  assert.equal(s.indices,base.indices);assert.equal(s.colors,base.colors);
  assert.equal(s.skinIndices,base.skinIndices);assert.equal(s.skinWeights,base.skinWeights);
  assert.equal(s.bones.length,22);
  for(const a of s.bones.filter(x=>x.name.startsWith('l_'))){
   const b=s.bones.find(x=>x.name==='r_'+a.name.slice(2));
   close(a.position[0],-b.position[0]);close(a.position[1],b.position[1]);close(a.position[2],b.position[2]);
  }
  assert.ok(variant.height>=ANATOMY.height*.91&&variant.height<=ANATOMY.height*1.09);
  assert.ok(s.fit.upperLeg>=.425&&s.fit.lowerLeg>=.404);
  close(s.bones.find(x=>x.name==='l_shin').position[1],-s.fit.upperLeg);
  close(s.bones.find(x=>x.name==='r_foot').position[1],-s.fit.lowerLeg);
  close(projectR16PlayerLandmark(variant,0,0,0)[1],0);
  let yMin=Infinity;for(let i=1;i<s.positions.length;i+=3)yMin=Math.min(yMin,s.positions[i]);
  assert.ok(Math.abs(yMin-lowest)<.0025,'foot dropped from ground plane');
  for(let i=0;i<s.positions.length;i+=129){
   assert.ok([s.positions[i],s.positions[i+1],s.positions[i+2]].every(Number.isFinite));
   close(Math.hypot(s.normals[i],s.normals[i+1],s.normals[i+2]),1,2e-6);
  }
  let y=-Infinity;
  for(let n=0;n<100;n++){const Y=projectR16PlayerLandmark(variant,0,n*.023,0)[1];assert.ok(Y>y);y=Y;}
 }
 assert.equal(fingerprints.size,100);assert.ok(shapeMax-shapeMin>.12);
 assert.equal(h(createR16PlayerSurface(1000,base).positions),h(createR16PlayerSurface(1000,base).positions));
});
test('seeded poses use fitted leg lengths in the existing IK and reset exactly to the fitted rig',()=>{
 for(const seed of [1000,1017,1042,1088,1099]){
  const s=createR16PlayerSurface(seed),calls=[];
  const p=createAnatomicalPose({rig:s.bones,fit:s.fit,solveIK:x=>{calls.push(x);return null;}});
  for(const action of ['idle','walk','sprint','crouch_walk','jump','fall','land','dodge','block','light_attack']){
   const pose=p.update({dt:.016,state:{x:2,y:0,z:1,heading:.9,grounded:action!=='fall',vx:3,vz:1},action,sample:(x,z)=>.06*x});
   for(const b of Object.values(pose))assert.ok([...b.position,...b.rotation].every(Number.isFinite));
  }
  assert.ok(calls.every(c=>c.upperLength===s.fit.upperLeg&&c.lowerLength===s.fit.lowerLeg));
  p.reset();
  for(const b of s.bones)assert.deepEqual(p.getPose()[b.name].position,b.position);
 }
});
test('shoulders alter independently of leg proportions; eyes ride their neutral deformation',()=>{
 const a=describeR16Player(3489),b=describeR16Player(81238);
 assert.notEqual(a.shoulderScale/a.pelvisScale,b.shoulderScale/b.pelvisScale);
 assert.notEqual(a.legLength/a.torsoLength,b.legLength/b.torsoLength);
 const unit=createArticulatedFighter({seed:3492});
 assert.equal(unit.skeleton.bones.length,22);
 assert.equal(unit.bones.get('head').children.filter(x=>x.isMesh).length,4);
 assert.ok(unit.playerVariant.height>2);
 const shelf=Array.from({length:9},(_,i)=>describeR16Player(i+1));
 assert.ok(Math.max(...shelf.map(s=>s.shoulderScale))-Math.min(...shelf.map(s=>s.shoulderScale))>.10);
});
