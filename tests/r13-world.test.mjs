import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {createR13RouteSpec,createR13RouteProgress,r13SurveyFootingIsClear} from '../src/r13-world-route.js';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const fixture=(i,alternate=0)=>{
 const region=data.regions[i],seed=data.seed+i*109+alternate;
 const field=createWorldFields({seed}),boundary=sampleR9Boundary({
  limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field,authoredHeight:(x,z)=>surface(region.terrain,x,z)
 });
 return {region,seed,field,boundary,spec:createR13RouteSpec(region,{field,boundary,at:boundary.at},seed)};
};

test('all six procedural surveys, under 16 seeds each, generate three grounded stations including wilderness',()=>{
 const seen=new Set();
 for(let i=0;i<6;i++)for(let alt=0;alt<16;alt++){
  const {region,seed,boundary,spec}=fixture(i,alt*1049);
  assert.ok(spec,'missing '+region.id+' '+seed);
  assert.equal(spec.stations.length,3);
  assert.equal(spec.stations[0].z>-region.terrain.lim,true);
  assert.equal(spec.stations[2].z<-region.terrain.lim,true);
  assert.ok(spec.stations.every((s,j)=>j===0||s.z<spec.stations[j-1].z-6));
  for(const place of spec.stations){
   assert.ok(Number.isFinite(place.y));
   assert.equal(boundary.at(place.x,place.z).wet,false);
   assert.equal(boundary.at(place.x,place.z).bridge,false);
   assert.ok(r13SurveyFootingIsClear(region,place));
   assert.ok(region.sites.every(s=>Math.hypot(s.x-place.x,s.z-place.z)>s.radius+4.5));
  }
  assert.deepEqual(fixture(i,alt*1049).spec,spec);
  seen.add(JSON.stringify(spec.stations.map(s=>[s.x,s.z])));
 }
 assert.ok(seen.size>=84,'not enough deterministic spatial variety');
});

test('all six distinct mechanics and objective chains survive save/resume and camp report',()=>{
 const keys=new Set(), key=()=>new Set(['e']),empty=()=>new Set();
 const styles=new Set();
 for(let i=0;i<6;i++){
  const {spec}=fixture(i),save=new Map(),options={read:id=>save.get(id),write:(id,n)=>save.set(id,n)};
  styles.add(spec.stations.map(v=>v.kind).join('|'));
  let route=createR13RouteProgress(spec,options);
  const afar=key();assert.equal(route.update({x:0,z:0},.02,afar,empty()),false);assert.ok(afar.has('e'));
  for(const [n,station] of spec.stations.entries()){
   const arrived={...station,grounded:true,vx:0,vz:0,heading:0};
   if(station.kind==='steady'){
    route.update({...arrived,vx:2},.08,key(),empty());assert.equal(route.state().completed,n);
    for(let j=0;j<8;j++)route.update(arrived,.09,empty(),empty());
    route.update(arrived,.09,key(),empty());
   }else if(station.kind==='shelter'){
    route.update(arrived,.09,key(),empty());assert.equal(route.state().completed,n);
    route.update(arrived,.09,key(),new Set(['c']));
   }else if(station.kind==='hold'){
    keys.add('e');
    route.update(arrived,.09,key(),keys);assert.equal(route.state().completed,n);
    for(let j=0;j<11;j++)route.update(arrived,.09,empty(),keys);
    keys.clear();
   }else route.update(arrived,.09,key(),empty());
   assert.equal(route.state().completed,n+1,i+': '+station.kind);
   route=createR13RouteProgress(spec,options);assert.equal(route.state().completed,n+1);
  }
  assert.equal(route.state().phase,'return');assert.equal(route.state().active.role,'Camp register');
  const no=key();route.update(spec.stations[2],.09,no,empty());assert.ok(no.has('e'));
  route.update(spec.report,.09,key(),empty());
  assert.equal(route.state().phase,'reported');
  assert.equal(createR13RouteProgress(spec,options).state().phase,'reported');
 }
 assert.equal(styles.size,6);
});

test('out-of-range, airborne, and released hold inputs cannot report a false reading',()=>{
 const {spec}=fixture(3),route=createR13RouteProgress(spec),[p]=spec.stations;
 for(let j=0;j<12;j++)route.update({...p,grounded:false},.1,new Set(['e']),new Set(['e']));
 assert.equal(route.state().completed,0);
 for(let j=0;j<5;j++)route.update(p,.1,new Set(),new Set(['e']));
 route.update(p,.1,new Set(),new Set());
 for(let j=0;j<5;j++)route.update(p,.1,new Set(),new Set(['e']));
 assert.equal(route.state().completed,0);
 assert.equal(createR13RouteProgress(spec,{read:()=>1000}).state().completed,0);
});

test('home cues resolve beyond placed approach boards without steering off the real bridge',async()=>{
 const {createRoadHome}=await import('../src/r10-road-home.js');
 const {region,field,boundary}=fixture(1);
 const nav=createRoadHome(region,{field,boundary,at:boundary.at});
 const crossing=field.crossing(0,-9);
 assert.ok(crossing);
 assert.ok(!nav.crossingRecords.some(c=>c.band===-9));
 const cue=nav.routeState(crossing.mid.x,crossing.mid.z);
 assert.equal(cue.status,'cross');
 assert.equal(cue.station.role,'south bank');
 assert.ok(Math.abs(cue.station.z-crossing.south.z)<.001);
 assert.ok(Math.abs(cue.next.x-field.pathCenter(cue.next.z,0))<.001);
});
