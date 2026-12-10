import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createWorldFields,r9WorldPasses} from '../src/r9-world-fields.js';
import {terrainPasses,profileAt,createTerrainKit} from '../src/r9-terrain-kit.js';
import {riverPasses,createRiverKit} from '../src/r9-river-kit.js';
import {pathPasses,createPathKit} from '../src/r9-path-kit.js';
const seedAt=i=>(90121+Math.imul(i,2654435761))>>>0;
const q=x=>+x.toFixed(6),hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex');
const changed=(a,b,keys)=>keys.some(k=>Math.abs(a[k]-b[k])>1e-8);
const inputs=Array.from({length:220},(_,i)=>[(i*247%1557)*.61-453,(i*243%884)*.94-433]);
const proofSeed=90121;
export function computePassAudit(){
 const w=createWorldFields({seed:proofSeed});
 const routeChecks=Array.from({length:1400},(_,i)=>-250+i*.36).flatMap(z=>[0,1.55].map(v=>[w.pathCenter(z)+v,z]));
 const coords=[...inputs,...routeChecks];
 const passes=[];
 for(const row of r9WorldPasses){
  const pass=row.pass,increments=Object.fromEntries([['terrain',terrainPasses],['river',riverPasses],['path',pathPasses]]
    .map(([k,v])=>[k,Object.fromEntries(Object.entries(v[pass-1]).filter(([kk])=>kk!=='description'))]));
  const terrain=createTerrainKit(proofSeed,profileAt(terrainPasses,pass)),
   river=createRiverKit(proofSeed,profileAt(riverPasses,pass)),path=createPathKit(proofSeed,profileAt(pathPasses,pass));
  const counts=pass===1?null:{terrain:0,river:0,path:0};
  if(counts){
   const oldT=createTerrainKit(proofSeed,profileAt(terrainPasses,pass-1)),oldR=createRiverKit(proofSeed,profileAt(riverPasses,pass-1)),
    oldP=createPathKit(proofSeed,profileAt(pathPasses,pass-1));
   for(const [x,z] of coords){
    const r=river.section(x,z);
    counts.river+=+changed(oldR.section(x,z),r,['distance','width','waterHeight','bed','valley','bar']);
    const a=oldT.derive(x,z,oldT.raw(x,z),r),b=terrain.derive(x,z,terrain.raw(x,z),r);
    counts.terrain+=+changed(a,b,['groundHeight','erosion','biome']);
    const prior=oldP.section(x,z,terrain.raw),now=path.section(x,z,terrain.raw);
    counts.path+=+(changed(prior,now,['distance','width','shoulder','wear'])||changed(oldP.condition(b,prior,r),path.condition(b,now,r),['roadMask','height']));
   }
   assert.ok(Object.values(counts).every(Boolean),JSON.stringify({pass,counts}));
  }
  const members=[];
  for(let i=0;i<100;i++){
   const seed=seedAt(i),field=createWorldFields({seed,pass});
   const patchX=(i%9)-4,patchZ=Math.floor(i/9)-5;
   const samples=Array.from({length:11},(_,j)=>field.sample(patchX*48+3*j,patchZ*48+((i+j*7)%43)));
   assert.ok(samples.every(s=>Object.values(s).filter(x=>typeof x==='number').every(Number.isFinite)));
   members.push({seed,patch:[patchX,patchZ],digest:hash(samples),sampleCount:samples.length});
  }
  assert.equal(new Set(members.map(m=>m.digest)).size,100);
  passes.push({...row,increments,measuredChangedCases:counts,changeCompareCases:counts?coords.length:null,seededFieldWitnesses:members});
 }
 let bridgeCases=0,riverCases=0,clear=Infinity,erosion=0,maxGrade=0;
 for(const seed of [11217,proofSeed,179713]){
  const world=createWorldFields({seed});
  for(let x=-625;x<625;x+=2.6)for(const band of [-4,-1,0,1,8]){
   const a=world.sample(x,world.riverCenter(x,band));assert.ok(a.wet);riverCases++;
   erosion=Math.max(erosion,a.erosion);
  }
  for(const route of [0,1])for(let z=-420,last=null;z<420;z+=.18){
   const s=world.sample(world.pathCenter(z,route),z);
   assert.ok(s.path);
   if(last!==null)maxGrade=Math.max(maxGrade,Math.abs(s.height-last)/.18);
   if(s.bridge&&s.wet){bridgeCases++;clear=Math.min(clear,s.height-s.waterHeight);}
   last=s.height;
  }
 }
 assert.ok(maxGrade<.55 && clear>.25);
 return {source:'R9 deterministic terrain, path, river field kits',normalizedPatchCoordinates:'Signed world lattice, sampled exactly at shared axes',
  seededFieldsPerPass:100,highLevel:{baselineKits:3,measuredUpgrades:27,riverCases,wetDeckCases:bridgeCases,
   maximumSampledValleyCutMeters:q(erosion),minimumDeckClearanceMeters:q(clear),maximumSampledCenterlineGrade:q(maxGrade)},
  constraints:['Constructive erosion and deposition; not a time-stepped hydraulic simulation.','World generation is unbounded procedurally within browser numeric precision.','Field audit does not prove rendered draw calls, camera playability or controller input.'],passes};
}
