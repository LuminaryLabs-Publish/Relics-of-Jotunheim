import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createTownPopulation,decideResident,residentRoutine} from '../src/settlement-kit/population-kit.js';

const region=(JSON.parse(await readFile(new URL('../public/expedition/content.json',import.meta.url),'utf8'))).regions[0];
const input={routes:region.routes};
const fixture=createTownPopulation(90121,input);
const ids=xs=>new Set(xs);
test('250 individual town resident recipes and 750 distinct usable sites reproduce exactly',()=>{
 const {residents,sites,graphSignature}=fixture;
 assert.equal(residents.length,250);assert.equal(sites.length,750);
 for(const key of ['id','name','seed','personalitySignature'])assert.equal(ids(residents.map(r=>r[key])).size,250);
 const distinct=ids(residents.map(r=>JSON.stringify({style:r.style,palette:r.palette})));
 assert.equal(distinct.size,250);assert.ok(ids(residents.map(r=>r.role)).size>=10);
 assert.equal(ids(sites.map(s=>s.id)).size,750);assert.equal(ids(sites.map(s=>s.x+':'+s.z)).size,750);
 for(const r of residents){
  assert.ok(r.age>=20&&r.age<=90);assert.ok(r.home!==r.work&&r.work!==r.social);
  assert.equal(r.anchors.home.residentId,r.id);assert.equal(r.anchors.work.residentId,r.id);
  assert.equal(r.anchors.social.residentId,r.id);assert.ok(Object.values(r.traits).every(t=>t>0&&t<1));
 }
 assert.deepEqual(createTownPopulation(90121,input),fixture);
 assert.notEqual(createTownPopulation(90122,input).graphSignature,graphSignature);
 assert.equal(createTownPopulation(90121,{count:246}).residents.length,246);
 assert.throws(()=>createTownPopulation(-1),/uint32/);
});
function segmentDistance(p,a,b){
 const dx=b[0]-a[0],dz=b[2]-a[2],den=dx*dx+dz*dz;
 const t=den?Math.min(1,Math.max(0,((p.x-a[0])*dx+(p.z-a[2])*dz)/den)):0;
 return Math.hypot(p.x-a[0]-t*dx,p.z-a[2]-t*dz);
}
test('every personal residence, work and meeting anchor clears actual world-route corridors',()=>{
 for(const site of fixture.sites){
  assert.ok(Math.hypot(site.x,site.z)>3.5);
  for(const route of region.routes)for(let i=1;i<route.points.length;i++){
   const distance=segmentDistance(site,route.points[i-1],route.points[i]);
   assert.ok(distance>=Math.max(.65,route.width)+.548,site.id+' blocks a route');
  }
 }
});
test('graphs exercise diverse routines and reactions on the same stimulus; nothing uses random state',()=>{
 const seen=new Set(),tags=new Set();
 for(const resident of fixture.residents){
  tags.add(JSON.stringify(resident.decision));
  const allStates=new Set(resident.decision.states);
  assert.ok(allStates.has(resident.decision.start));
  assert.ok(resident.decision.edges.every(e=>allStates.has(e.state)&&(!e.otherwise||allStates.has(e.otherwise))));
  for(let t=0;t<181;t+=6){
   const routine=residentRoutine(resident,t);
   assert.ok(allStates.has(routine.action)&&Number.isFinite(routine.anchor.x)&&routine.progress>=0&&routine.progress<=1);
   const context={time:t,distance:1.1,approachSpeed:.1};
   for(const s of [
    {time:t}, context, {...context,distance:.8,approachSpeed:3.1}, {...context,interacting:true},
    {...context,distance:2.1,magic:'waylight'},{...context,distance:2.1,magic:'stormglass'},
   ]){
    const result=decideResident(resident,s);
    assert.equal(result,decideResident(resident,s));assert.ok(allStates.has(result));seen.add(result);
   }
  }
 }
 assert.equal(tags.size,250);
 assert.deepEqual([...seen].sort(),['greet','inspect-magic','make-way','recoil','rest','socialize','talk','walk','watch','work']);
 const reactions=fixture.residents.map(r=>decideResident(r,{time:3,distance:2.7,magic:'helix'}));
 assert.ok(reactions.filter(a=>a==='inspect-magic').length>=20);
 assert.ok(reactions.filter(a=>a==='recoil').length>=20);
});
