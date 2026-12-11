import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {getEnemiesForRegion} from '../src/r13-enemy-catalog.js';
import {createR14FieldPlanner,FIELD_LIMITS,r14Dry,r14FieldSideSafe} from '../src/r14-spawn-planner.js';

const data=JSON.parse(readFileSync('public/expedition/content.json')),regions=[];
for(const [chapter,region] of data.regions.entries()){
 const seed=data.seed,field=createWorldFields({seed:seed+chapter*109});
 const limits=sampleR9Boundary({limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
 const world={field,at:limits.at},profiles=getEnemiesForRegion(chapter);
 const excluded=region.sites.map(p=>({...p,radius:p.radius+5}));
 const config={world,chapter,seed,profiles,excluded},q=createR14FieldPlanner(config);
 const points=[];
 for(let band=-24;band<=24;band++)for(let route=0;route<2;route++){
  const p=q.get(band,route);if(p)points.push(p);
 }
 const verify=createR14FieldPlanner(config);
 for(const p of [...points].reverse()){
  assert.deepEqual(verify.get(p.band,p.branch),p);
  assert.ok(r14Dry(world.at(p.trailX,p.trailZ))&&r14FieldSideSafe(world.at(p.x,p.z)));
 }
 const modes=[...new Set(points.map(x=>x.mode))].sort();
 assert.ok(modes.length>=8);assert.ok(q.stats().cached<=FIELD_LIMITS.cache);
 const pick=points.filter(x=>x.z<0).sort((a,b)=>b.z-a.z).slice(0,1);
 regions.push({id:region.id,sites:points.length,positive:points.filter(p=>p.band>=0).length,negative:points.filter(p=>p.band<0).length,modes,
  distinctProfiles:new Set(points.map(x=>x.profileId)).size,firstNorth:pick[0],maxCached:q.stats().cached,
  pointFingerprint:createHash('sha256').update(JSON.stringify(points)).digest('hex')});
}
const report={pass:true,mode:'Actual regional heightfields and real regional roster; signed -24 through +24 bands and both branches; survey/rune/camp safety and lifecycle separately tested',limits:FIELD_LIMITS,regions};
const dir='artifacts/r14-field';mkdirSync(dir,{recursive:true});writeFileSync(dir+'/slot-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(regions.map(x=>x.id+': '+x.sites+' dry sites, '+x.modes.length+' modes').join('\n'));
