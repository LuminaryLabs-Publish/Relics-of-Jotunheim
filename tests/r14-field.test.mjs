import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene} from 'three';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {getEnemiesForRegion} from '../src/r13-enemy-catalog.js';
import {createR14FieldPlanner,planR14FieldSpawn,r14Dry,r14FieldSideSafe,FIELD_LIMITS} from '../src/r14-spawn-planner.js';
import {createR14FieldEnemies} from '../src/r14-field-enemies.js';

const data=JSON.parse(readFileSync(new URL('../public/expedition/content.json',import.meta.url)));
function trueWorld(chapter){
 const region=data.regions[chapter],seed=data.seed,field=createWorldFields({seed:seed+chapter*109});
 const boundary=sampleR9Boundary({limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
 const excluded=region.sites.map(p=>({...p,radius:p.radius+5}));
 return {chapter,seed,world:{field,at:boundary.at},excluded,profiles:getEnemiesForRegion(chapter)};
}
const flat={
 field:{pathCenter:(_z,branch=0)=>branch?24:0},
 at(x){return {height:0,wet:false,bridge:false,region:'wilderness',edge:1,pathDistance:Math.min(Math.abs(x),Math.abs(x-24)),pathWidth:1.45,riverDistance:30,riverWidth:4};}
};
test('all six actual streamed regions sample regional profiles, dry shoulders, and signed keys',()=>{
 for(let chapter=0;chapter<6;chapter++){
  const args=trueWorld(chapter),planner=createR14FieldPlanner(args),modes=new Set(),ids=new Set();
  const positives=[],negatives=[];
  for(let band=-24;band<=24;band++)for(let branch=0;branch<=1;branch++){
   const p=planner.get(band,branch);if(!p)continue;
   assert.ok(r14FieldSideSafe(args.world.at(p.x,p.z)));assert.ok(r14Dry(args.world.at(p.trailX,p.trailZ)));
   assert.ok(args.profiles.some(r=>r.id===p.profileId));
   assert.ok(args.excluded.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>=q.radius));
   assert.ok(Math.hypot(p.x-p.trailX,p.z-p.trailZ)>FIELD_LIMITS.wake);
   assert.ok(!ids.has(p.key));ids.add(p.key);modes.add(p.mode);
   (p.band>=0?positives:negatives).push(p);
  }
  assert.ok(modes.size>=8&&ids.size>=35,chapter+' insufficient regional mix');
  assert.ok(positives.length&&negatives.length);assert.ok(planner.stats().cached<=FIELD_LIMITS.cache);
 }
});
test('stable recipe after streaming order and eviction; launch refuses protected sites and water',()=>{
 const args={world:flat,chapter:0,seed:90121,profiles:getEnemiesForRegion(0)},p=createR14FieldPlanner(args);
 const baseline=p.get(-73,1);
 assert.ok(baseline);
 for(let i=-80;i<75;i++)p.get(i,0);
 assert.deepEqual(p.get(-73,1),baseline);assert.ok(p.stats().cached<=54);
 assert.notEqual(p.get(73,1).key,baseline.key);
 assert.equal(planR14FieldSpawn({...args,band:-73,branch:1,excluded:[{x:baseline.x,z:baseline.z,radius:100}]}),null);
 assert.equal(planR14FieldSpawn({...args,band:-73,world:{...flat,at:()=>({...flat.at(0),wet:true})}}),null);
 assert.equal(planR14FieldSpawn({...args,band:-73,world:{...flat,at:()=>({...flat.at(0),bridge:true})}}),null);
 assert.equal(planR14FieldSpawn({...args,band:-73,world:{...flat,waystationsNear:z=>[{x:0,z,radius:18}]}}),null);
});
function setup(){
 const org={appendChild(el){el.parent=this;},ownerDocument:{createElement(){return {dataset:{},style:{},setAttribute(){},remove(){this.parent=null;}};}}};
 const scene=new Scene(),host=org,chapter=0,seed=90121;
 const expedition={worldStream:flat,huntCamp:{x:0,z:0}};
 const api=createR14FieldEnemies({scene,host,expedition,chapter,seed});
 const planner=createR14FieldPlanner({world:flat,chapter,seed,excluded:[{x:0,z:0,radius:22}],profiles:getEnemiesForRegion(0)});
 return {api,scene,p:planner.get(-10,0)};
}
const state=(x,z,heading=0)=>({x,y:0,z,heading,grounded:true,dodgeRemaining:0});
test('route pass is nonblocking, entering the shoulder engages, returning or trial exclusivity despawns',()=>{
 const {api,p,scene}=setup(),trail=state(p.trailX,p.trailZ),side=state(p.x,p.z);
 api.tick(trail);assert.equal(api.stats().phase,'watching');assert.equal(api.stats().live,1);
 for(let i=0;i<150;i++)api.tick(trail);
 assert.equal(api.stats().started,0);assert.equal(api.stats().playerHP,100);
 api.tick(side);assert.ok(api.active());
 api.tick(trail);assert.ok(!api.active());assert.equal(api.stats().live,0);assert.equal(api.stats().escaped,1);
 api.reset();api.tick(side);assert.equal(api.stats().started,2);
 api.tick(side,{},1/60,false,true);assert.equal(api.stats().live,0);
 assert.ok(api.stats().peak<=FIELD_LIMITS.live);
 api.dispose();assert.equal(scene.children.length,0);
});
test('defeat is local and resets cleanly; trophy clears only after the encounter was won',()=>{
 const {api,p}=setup(),side=state(p.x,p.z+.95);
 api.tick(side);
 for(let i=0;i<4500&&!api.stats().defeated;i++)api.tick(side,{},1/60);
 assert.ok(api.stats().defeated>0,'no local defeat for standing in range');
 assert.equal(api.stats().live,0);assert.equal(api.stats().playerHP,100);
 assert.equal(api.input(side,new Set(['e'])),false);
 api.reset();api.tick(side);
 for(let i=0;i<16&&api.stats().phase!=='victory';i++)api.tick(side,{strike:true},1/60);
 assert.equal(api.stats().phase,'victory');
 const e=new Set(['e']);assert.equal(api.input(side,e),true);assert.equal(e.size,0);
 assert.equal(api.stats().claimed,1);assert.equal(api.stats().stored,1);
 api.reset();api.tick(side);assert.notEqual(api.stats().slot,p.key);
 assert.ok(api.stats().peak<=FIELD_LIMITS.live);
 api.dispose();
});
