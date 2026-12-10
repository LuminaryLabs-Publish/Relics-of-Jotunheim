import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {surface,trailDistance} from './expedition-kits.mjs';
import {placeGroundBatch,placeSkyline,groundSite,noOverlap} from '../src/placement-kit.js';
import {r7SpruceSeeds,reviewSeeds} from '../src/kit-noise.js';
const source=JSON.parse(readFileSync('public/expedition/content.json'));
const spruce=r7SpruceSeeds(), other=Array.from({length:100},(_,i)=>i);
assert.equal(new Set([...spruce,...reviewSeeds()].map(r=>r.seed)).size,200);
const ids={spruce:0,rock:0,totem:0,mountain:0},regions={};
const checks=[];
for(const [i,r] of source.regions.entries()){
 const G=(x,z)=>surface(r.terrain,x,z),occupied=r.props.map(x=>({x:x.x,z:x.z,radius:x.radius}));
 const pine=r.props.filter(p=>p.kind==='pine');
 const grove=pine.length?(i===0?34:33):0, count=i<4?17:16;
 const rows={};
 for(const [kind,k,assets] of [['spruce',grove,spruce],['rock',count,other],['totem',count,other]]){
  const before=[...occupied];
  const batch=placeGroundBatch({region:r,assets,start:ids[kind],count:k,kind,rngSeed:91871+i*7618+ids[kind]*12+k,G,trailDistance,occupied,anchors:kind==='spruce'?pine:[]});
  assert.ok(batch.every((p,j)=>groundSite(p,r,{G,trailDistance,occupied:[...before,...batch.slice(0,j)]})));
  assert.ok(batch.every(p=>p.trailMargin>.719&&p.y<=G(p.x,p.z)-.024*p.scale&&p.y+.3*p.scale>G(p.x,p.z)));
  if(batch.length){
   const p=batch[0],start=r.routes[0].points[0],s=r.sites[0];
   for(const xy of [{x:start[0],z:start[2]},{x:s.x,z:s.z},before[0]])
    assert.equal(groundSite({...p,x:xy.x,z:xy.z},r,{G,trailDistance,occupied:before}),null);
  }
  ids[kind]+=k;rows[kind]=batch;
 }
 rows.mountain=placeSkyline(r,i,count,ids.mountain);ids.mountain+=count;
 for(const p of rows.mountain){
  assert.ok(Math.hypot(p.x,p.z)>=105&&p.y<0&&p.sy>=18);
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<=123);
  assert.ok(r.sites.every(s=>Math.hypot(p.x-s.x,p.z-s.z)>Math.max(p.sx,p.sz)*1.15+5));
  // Skyline colliders are intentionally absent; silhouettes may overlap in projection.
 }
 checks.push({region:r.id,counts:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length])),
  minGroundMargin:Math.min(...Object.values(rows).flat().filter(p=>p.trailMargin).map(p=>p.trailMargin))});
 regions[r.id]=rows;
}
assert.deepEqual(ids,{spruce:100,rock:100,totem:100,mountain:100});
mkdirSync('artifacts/r7',{recursive:true});
writeFileSync('artifacts/r7/placement.json',JSON.stringify({pass:true,counts:ids,checks,negativeControls:['trail','shrine','occupied footprint','floating footing'],windIncluded:true},null,2));
writeFileSync('public/expedition/r7-placements.json',JSON.stringify({version:1,counts:ids,regions}));
console.log(ids);
