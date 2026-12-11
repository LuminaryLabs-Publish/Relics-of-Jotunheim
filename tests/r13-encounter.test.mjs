import test from 'node:test';
import assert from 'node:assert/strict';
import {attackKind,startEncounter,stepEncounter} from '../src/gameplay/r13-encounter-rules.js';
const make=(mode='approach',more={})=>({id:mode,tactics:{mode,maxRange:2.5,minRange:.4,preferredRange:2.2,moveSpeed:2,windup:.35,recover:.7,strikeDamage:17,health:73,guard:.8,strafe:.7,retreat:.9,burst:.28,...more}});
const create=(m,over={})=>startEncounter(make(m,over),{x:0,z:-2},{x:0,z:0});
const P={x:0,z:0,facingX:0,facingZ:-1};
const ticks=(s,p,count=1,ground)=>{for(let i=0;i<count;i++)stepEncounter(s,p,1/60,ground);};
test('windup locks direction and has a real punish window',()=>{
 const s=create('hold');ticks(s,P,17);
 assert.equal(s.phase,'windup');assert.equal(s.playerHP,100);
 ticks(s,P,39);assert.equal(s.phase,'recovery');assert.ok(s.playerHP<100);
 const hp=s.hp;ticks(s,{...P,strike:true});assert.equal(hp-s.hp,34);
});
test('guard is directional; dodge avoids damage; leaving arena is recoverable',()=>{
 for(const [p,out] of [[{...P,blocking:true},96],[{...P,dodging:true},100],[{...P,blocking:true,facingZ:1},83]]){
  const s=create('hold');ticks(s,p,45);assert.equal(s.playerHP,out);
 }
 const s=create();ticks(s,{...P,z:25});assert.equal(s.result,'retreat');
});
test('all attack algorithms differ; projectiles need travel time and can miss',()=>{
 assert.equal(new Set(['keep-away','rush','hold','orbit','approach'].map(attackKind)).size,5);
 const s=create('keep-away',{maxRange:10,preferredRange:5,retreat:0});s.z=-6;
 ticks(s,P,40);assert.ok(s.projectile);assert.equal(s.playerHP,100);
 ticks(s,{...P,x:5},27);assert.equal(s.playerHP,100);
 const hit=create('keep-away',{maxRange:10,preferredRange:5,retreat:0});hit.z=-6;
 ticks(hit,P,83);assert.ok(hit.playerHP<100);
});
test('terrain contract can reject motion and station camps stay bounded',()=>{
 const s=create('approach');s.z=-12;ticks(s,P,120,()=>false);assert.equal(s.z,-12);assert.equal(s.x,0);
});
test('relic echo interrupts a telegraph and does not masquerade as damage',()=>{
 const s=create('hold');ticks(s,P,17);assert.equal(s.phase,'windup');
 ticks(s,{...P,echo:true});assert.equal(s.phase,'recovery');assert.equal(s.hp,73);
 assert.match(s.lastEvent,/disrupted/);assert.ok(s.echoProtection>0);assert.equal(s.playerHP,100);
});
