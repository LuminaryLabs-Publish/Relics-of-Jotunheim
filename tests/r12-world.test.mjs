import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {octaveNoise,rotatedOctaveNoise} from '../src/kit-noise.js';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary,createR9Stream} from '../src/r9-world-stream.js';
import {createRoadHome} from '../src/r10-road-home.js';
import {planPatches} from '../src/r11-stream-policy.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const region=data.regions[1],seed=data.seed+109;
const options={region,seed,authoredHeight:(x,z)=>surface(region.terrain,x,z)};
const field=createWorldFields({seed});
const boundary=sampleR9Boundary({...options,limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field});
const nav=createRoadHome(region,{field,boundary,at:boundary.at});

test('rotated fine relief preserves magnitude, joins, and deterministic axis decorrelation',()=>{
 const contributions=[];
 for(const seed of [90230,93205,16349,89111]){
  for(let i=-8;i<=8;i++){
   const x=i*48,z=i*2.47;
   const f=rotatedOctaveNoise(seed,x,z);
   assert.ok(Number.isFinite(f)&&Math.abs(f)<=1);
   assert.ok(Math.abs(rotatedOctaveNoise(seed,x-.00001,z)-rotatedOctaveNoise(seed,x+.00001,z))<.001);
   contributions.push(Math.abs(f-octaveNoise(seed,x,z,3)));
  }
 }
 assert.ok(contributions.reduce((a,b)=>a+b,0)/contributions.length>.1);
});

test('world fork and second band resolve shared crossings in both branches, with dry approaches',()=>{
 const main=field.crossing(0,-2),ridge=field.crossing(1,-2);
 assert.ok(main&&ridge);assert.notEqual(main.key,ridge.key);
 assert.ok(field.branch(ridge.mid.z).separation>10);
 assert.equal(field.crossing(1,-2),ridge);
 for(const c of [main,ridge]){
  for(const p of [c.south,c.north]){const s=boundary.at(p.x,p.z);assert.ok(!s.wet&&!s.bridge);assert.ok(s.path);}
  const {x,z,height,waterHeight}=c.mid;
  assert.ok(height-waterHeight>.25);
  assert.ok(boundary.at(x,z).bridge);
  for(let zz=c.north.z;zz<c.south.z;zz+=.25){
   const xx=field.pathCenter(zz,c.route);
   const p=field.sample(xx,zz),next=field.sample(field.pathCenter(zz+.25,c.route),zz+.25);
   assert.ok(Math.abs(next.height-p.height)<.42,'quarter-meter route grade spike');
   if(p.wet)assert.ok(p.height>p.waterHeight+.25);
  }
 }
});

test('return cue stays on the alternate branch, and far crossing boards face dry approaches',()=>{
 const crossing=nav.crossingRecords.find(c=>c.route===1&&c.band===-2);assert.ok(crossing);
 for(const z of [crossing.mid.z,crossing.north.z-8,crossing.south.z+11]){
  const at=nav.routeState(field.pathCenter(z,1),z);
  assert.equal(at.route,1);
  assert.ok(Math.abs(at.next.x-field.pathCenter(at.next.z,1))<.005);
 }
 const signs=nav.downstreamBoards.filter(p=>p.route===1&&p.band===-2);
 assert.equal(signs.length,2);for(const b of signs){assert.ok(!boundary.at(b.x,b.z).wet);assert.ok(Math.abs(b.angle)<Math.PI*.5);}
});

test('close tile wins at both directions of a reversal, and movement builds one patch per update',()=>{
 const opt={ix:0,iz:-6,radius:2,skip:()=>false,has:(k)=>k==='0:-6',x:24,size:48,directional:true};
 assert.equal(planPatches({...opt,z:-287,dx:0,dz:-3}).work[0].cz,-7);
 assert.equal(planPatches({...opt,z:-241,dx:0,dz:3}).work[0].cz,-5);
 const root=new T.Group(),stream=createR9Stream({...options,field,root});
 try{
  stream.update(0,-291);
  for(const [i,z] of [-292,-293,-294,-293,-292].entries()){
   const old=stream.stats().loaded;stream.update(-i,z,{delta:1/60});
   assert.ok(stream.stats().loaded-old<=1);
  }
  assert.ok(stream.stats().resident<=25);
 }finally{stream.dispose();}
});
