import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary,streamProfile} from '../src/r9-world-stream.js';
import {createRoadHome} from '../src/r10-road-home.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const fixture=(index,seed=90121+index*109,profile=10)=>{
 const region=data.regions[index],entry=region.routes[0].points.at(-1),field=createWorldFields({seed,pass:profile});
 const boundary=sampleR9Boundary({limit:96,entry,authoredHeight:(x,z)=>surface(region.terrain,x,z),field,profile:streamProfile(profile)});
 return {region,world:{field,boundary,at:boundary.at},nav:createRoadHome(region,{field,boundary,at:boundary.at})};
};
test('home navigation finds actual dry approaches and a wet raised deck on two seeds',()=>{
 for(const seed of [90121,91519]){
  const {world,nav}=fixture(0,seed),b=nav.crossing;assert.ok(b);
  assert.ok(b.north.z<b.mid.z&&b.mid.z<b.south.z);
  for(const key of ['north','south']){assert.ok(!world.at(b[key].x,b[key].z).wet);}
  assert.equal(nav.boards.length,3);assert.ok(nav.boards.every(p=>!world.at(p.x,p.z).wet&&!world.at(p.x,p.z).bridge));
  const m=world.at(b.mid.x,b.mid.z);assert.ok(m.bridge&&m.wet&&m.height>m.waterHeight+.25);
  const z=b.north.z-10,left=nav.routeState(nav.center(z)-8,z);
  assert.equal(left.status,'rejoin');assert.ok(left.next.z<=b.north.z);
  const fromNorth=nav.routeState(nav.center(z),z);
  assert.equal(fromNorth.station.role,'north bank');
  const onBridge=nav.routeState(b.mid.x,b.mid.z);
  assert.equal(onBridge.status,'cross');assert.equal(onBridge.station.role,'south bank');
  const after=b.south.z+3;
  assert.equal(nav.routeState(nav.center(after),after).station.role,'timberline');
  assert.equal(nav.routeState(nav.center(-76),-76).station.role,'relic clearing');
  assert.equal(nav.routeState(0,0).status,'arrived');
 }
});
test('early review profiles do not invent a bridge or put markers at an absent crossing',()=>{
 const {nav}=fixture(0,90121,1);
 assert.equal(nav.crossing,null);assert.deepEqual(nav.boards.map(b=>b.role),['timberline']);
});
