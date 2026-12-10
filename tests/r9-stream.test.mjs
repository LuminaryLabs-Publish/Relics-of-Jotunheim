import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {createR9Stream,patchAddress,sampleR9Boundary,streamProfile,wildernessPace} from '../src/r9-world-stream.js';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {createGameEngine} from '../src/engine.js';
const region=JSON.parse(readFileSync('public/expedition/content.json','utf8')).regions[0];
const ground=(x,z)=>.004*x+.009*z;
const seed=90121;
test('patch addresses are stable at negative coordinates and exact shared edges',()=>{
 assert.deepEqual(patchAddress(0,-.0001),[0,-1]);
 assert.deepEqual(patchAddress(-48,-96),[-1,-2]);
 assert.deepEqual(patchAddress(48,96),[1,2]);
 assert.deepEqual(patchAddress(480000,-480000),[10000,-10000]);
});
test('authored heights are exact through the gate and blend continuously outside',()=>{
 const field=createWorldFields({seed}), entry=region.routes[0].points.at(-1);
 const gate=sampleR9Boundary({limit:96,authoredHeight:ground,entry,field});
 for(const x of [-96,-48,0,48,96]){
  assert.equal(gate.at(x,-96).height,ground(x,-96));
  assert.equal(gate.at(x,96).height,ground(x,96));
  assert.ok(Math.abs(gate.at(x,-96-.01).height-ground(x,-96))<.001);
  assert.ok(Math.abs(gate.at(x,96+.01).height-ground(x,96))<.001);
 }
 assert.equal(gate.connectorX(entry[2]),entry[0]);
 assert.equal(gate.connectorX(gate.targetZ),field.pathCenter(gate.targetZ));
 // Fork conditioning blends distances instead of forcing zero at one input
 // center. Both legs still need to be inside the walkable tread through the merge.
 for(let z=-192;z<=-118;z+=.75)for(const route of [0,1]){
  const on=gate.at(field.pathCenter(z,route),z);
  assert.ok(on.pathDistance<=on.pathWidth, 'fork smoothing must not leave the selected centerline');
  assert.equal(wildernessPace(on),1);
 }
});
test('ten stream profiles each have a distinct semantic configuration',()=>{
 const values=Array.from({length:10},(_,i)=>streamProfile(i+1));
 assert.equal(new Set(values.map(x=>JSON.stringify(x))).size,10);
 assert.ok(values[9].deck&&values[9].shore&&values[9].scatter>=7&&values[9].radius===2);
});
test('live resident ring evicts actual geometry, reacquires deterministic arrays and streams rivers',()=>{
 const root=new T.Group(), kit=createR9Stream({root,region,authoredHeight:ground,seed,pass:10});
 const inside=kit.at(0,0);assert.equal(inside.height,0);assert.equal(inside.region,'authored');
 kit.update(0,-120);assert.equal(kit.stats().loaded,2);assert.ok(kit.stats().pending>0);
 kit.update(0,-120,{eager:true});
 assert.ok(kit.stats().resident<=25);assert.ok(kit.stats().riverPatches>0);
 const select=()=>kit.cameraMeshes().find(o=>o.parent.name==='R9 patch 0:-3'&&o.name!=='R9 ford bridge');
 const original=select();assert.ok(original);const snapshot=[...original.geometry.attributes.position.array];
 let disposed=false;original.geometry.addEventListener('dispose',()=>disposed=true);
 kit.update(-9800,10500,{eager:true});
 assert.ok(disposed);assert.equal(kit.stats().resident,25);assert.ok(kit.stats().removed>0);
 assert.ok(kit.stats().bridgePatches>0||kit.stats().riverPatches>0);
 kit.update(0,-120,{eager:true});assert.deepEqual([...select().geometry.attributes.position.array],snapshot);
 // exact seam by vertex and normal, both tiles rendered at the same LOD
 const next=kit.cameraMeshes().find(o=>o.parent.name==='R9 patch 1:-3'&&o.name!=='R9 ford bridge'),a=select().geometry,b=next.geometry;
 for(let j=0;j<33;j++){
  assert.equal(a.attributes.position.getY(j*33+32),b.attributes.position.getY(j*33));
  for(const k of ['getX','getY','getZ'])assert.equal(a.attributes.normal[k](j*33+32),b.attributes.normal[k](j*33));
 }
 kit.dispose();assert.equal(root.children.length,0);assert.equal(kit.stats().resident,0);
});
test('riverbed skating penalty does not apply to raised crossings',()=>{
 const field=createWorldFields({seed}), f=field.riverCenter(0,-1),gate=sampleR9Boundary({limit:96,authoredHeight:ground,entry:region.routes[0].points.at(-1),field});
 let bridge,water;
 for(let z=f-18;z<f+18;z+=.125){
  const p=gate.at(field.pathCenter(z),z),w=gate.at(-33,z);
  if(p.bridge&&p.wet)bridge=p;
  if(w.wet&&!w.bridge)water=w;
 }
 assert.ok(bridge&&water);
 assert.ok(bridge.height>=bridge.waterHeight+.30);
 assert.ok(bridge.renderedGround<bridge.height-.50);
 assert.equal(wildernessPace(bridge),1);assert.equal(wildernessPace(water),.53);
});
test('arena is still bounded; expedition mode advances through former edge without a warp',()=>{
 const engine=createGameEngine(),motion=createPlayerMotion(engine,{sample:()=>({groundHeight:0,normal:{x:0,y:1,z:0}}),
  boundaryRadius:0,locomotionConfig:{actorId:'roj-fighter',speed:3.1,sprintSpeed:5.7,dashSpeed:11,groundAcceleration:26,airAcceleration:7,groundDrag:.3,airDrag:.1,gravity:19,jumpSpeed:7.5,jumpCooldown:.18,dashCooldown:.7,killY:-1000,start:{x:0,y:0,z:-95.9},grounded:true}});
 motion.tick({forward:true,sprint:true},1/30);
 for(let k=0;k<17;k++)motion.tick({forward:true,sprint:true},1/30);
 assert.ok(motion.getState().z< -97);
 assert.ok(motion.getState().grounded);
});
