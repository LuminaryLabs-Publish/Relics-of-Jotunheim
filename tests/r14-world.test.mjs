import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {createR9Stream,sampleR9Boundary} from '../src/r9-world-stream.js';
import {createLongStations} from '../src/r14-long-geography.js';
const d=JSON.parse(fs.readFileSync('public/expedition/content.json'));
function fixture(i,longPass=5){
 const region=d.regions[i],seed=d.seed+i*109,field=createWorldFields({seed,longPass}),authoredHeight=(x,z)=>surface(region.terrain,x,z);
 const boundary=sampleR9Boundary({limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field,authoredHeight});
 return {region,seed,field,authoredHeight,boundary};
}

test('all five stages survive exact old fields and independently enable geography, routes, guidance, geometry, and bounded work',()=>{
 const base=fixture(0,0);
 for(let longPass=1;longPass<=5;longPass++){
  const {region,field,seed,boundary,authoredHeight}=fixture(0,longPass);
  for(const z of [0,-24,-117,-150,-183,-303,-449+1])for(const x of [-22,0,13]){
   assert.deepEqual(field.sample(x,z),base.field.sample(x,z));
   assert.deepEqual(boundary.at(x,z),base.boundary.at(x,z));
  }
  const q=field.sample(8,-900);
  assert.ok(q.district);assert.notEqual(q.baseHeight,base.field.sample(8,-900).baseHeight);
  assert.equal(field.pathCenter(-890,1)===base.field.pathCenter(-890,1),longPass===1);
  const sites=createLongStations({field,seed,at:boundary.at,stage:longPass});
  assert.equal(!!sites.station(0),longPass>=3);
  if(longPass>=3)assert.ok(sites.state(0,-800).distance>0);
  if(longPass===4){
   const root=new T.Group(),world=createR9Stream({root,region,field,seed,authoredHeight,longPass});
   const row=world.waystation(4);
   world.update(row.x,row.z,{eager:true});
   const props=root.getObjectsByProperty('name','R14 waystone '+row.km.toFixed(2)+' km');
   assert.equal(props.length,1);
   assert.ok(props[0].children.every(e=>e.geometry.name.startsWith('R7 rock ')||e.geometry.userData.factory==='r14-fitted-profile'));
   world.dispose();
  }
 }
});
test('all six seeded primary trails sustain 4.55 km, named district variation, and raised crossings',()=>{
 const rows=[];
 for(let chapter=0;chapter<6;chapter++){
  const {field,seed,boundary}=fixture(chapter),districts=new Set();
  let previous=null,maxGrade=0,wet=0,bridges=0,alternate=0;
  for(let z=-118;z>=-4550;z-=.5){
   const point=boundary.at(field.pathCenter(z),z);assert.ok(Number.isFinite(point.height));
   assert.ok(point.pathDistance<=point.pathWidth+.10);
   if(point.wet){assert.ok(point.bridge&&point.height>point.waterHeight+.26);wet++;}
   if(point.district)districts.add(point.district);
   if(previous)maxGrade=Math.max(maxGrade,Math.abs(previous.height-point.height)/.5);
   previous=point;
  }
  for(let band=-4;band>=-35;band--){
   const main=field.crossing(0,band),secondary=field.crossing(1,band);assert.ok(main);
   bridges++;
   for(const bank of [main.south,main.north])assert.equal(boundary.at(bank.x,bank.z).wet,false);
   if(secondary&&field.branch(secondary.mid.z).distinct){alternate++;assert.ok(boundary.at(secondary.mid.x,secondary.mid.z).bridge);}
  }
  assert.ok(maxGrade<.66);assert.ok(districts.size>=5&&wet>100&&alternate>=10);
  rows.push({chapter,seed,maxGrade,distinctDistricts:[...districts],bridges,alternate,wetSamples:wet});
 }
 fs.mkdirSync('artifacts/r14-world',{recursive:true});
 fs.writeFileSync('artifacts/r14-world/geographic-matrix.json',JSON.stringify({rangeMeters:4550,interval:.5,method:'finite field/contact and crossing audit; not browser',rows},null,2));
});
test('signed cuts and fork recurrence are continuous and unchanged after waystone cache eviction',()=>{
 const {field,boundary,seed}=fixture(1),route=createLongStations({field,at:boundary.at,seed,stage:5}),row=route.station(4);
 assert.ok(row.km>3.7);
 for(let i=0;i<200;i++)route.station(i);
 assert.deepEqual(route.station(4),row);assert.ok(route.cacheSize()<=32);
 for(let z=-550;z>-4550;z-=1.25){
  for(const lane of [0,1])assert.ok(Math.abs(field.pathCenter(z-.01,lane)-field.pathCenter(z+.01,lane))<.032);
 }
 // Long branches do not repeat the identical 183m loop archetype.
 const gaps=Array.from({length:25},(_,n)=>field.branch(-715-n*17).separation);
 assert.ok(gaps.some((a,i)=>Math.abs(a-field.branch(-715-i*17-183).separation)>5));
 assert.equal(route.state(row.x,row.z).status,'at waystone');
 assert.equal(route.state(row.x,row.z+35).active.id,row.id);
 assert.equal(route.state(row.x,row.z-35,{home:true}).active.id,row.id);
});
test('real 48 m meshes stream around a remote stone, unload and recover exactly within 25 slots',()=>{
 const {region,field,seed,authoredHeight}=fixture(0),root=new T.Group();
 const world=createR9Stream({root,region,field,seed,authoredHeight,longPass:5});
 const stone=world.waystation(5),x=stone.postX,z=stone.z,ix=Math.floor(x/48),iz=Math.floor(z/48);
 const show=()=>root.getObjectByName('R14 waystone '+stone.km.toFixed(2)+' km');
 try{
  world.update(x,z,{eager:true});
  const first=show();assert.ok(first);const fixed=first.position.toArray();
  const a=root.getObjectByName('R9 patch '+ix+':'+iz).children[0].geometry.getAttribute('position'),b=root.getObjectByName('R9 patch '+(ix+1)+':'+iz).children[0].geometry.getAttribute('position');
  for(let j=0;j<33;j++)assert.equal(a.getY(j*33+32),b.getY(j*33));
  world.update(x+48*8,z-48*8,{eager:true});assert.ok(!show());
  world.update(x,z,{eager:true});assert.deepEqual(show().position.toArray(),fixed);
  assert.ok(world.stats().resident<=25&&world.stats().peak<=25&&world.stats().removed>0);
 }finally{world.dispose();}
});
