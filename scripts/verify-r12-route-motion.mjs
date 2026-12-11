import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {thicketTravel} from '../src/thicket-placement-kit.js';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary,wildernessPace} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const thicket=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
for(const chapter of [0,1])test('continuous pinned engine path on chapter '+chapter,()=>{
 const dir='artifacts/r12-world';fs.mkdirSync(dir,{recursive:true});
 const region=data.regions[chapter],seed=data.seed+chapter*109,field=createWorldFields({seed}),road=region.routes[0].points,entry=road.at(-1);
 const boundary=sampleR9Boundary({limit:region.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
 const layout=thicket[region.id]??{trees:[],shrubs:[]},pace=thicketTravel(region,layout);
 const sample=(x,z)=>{
  const p=boundary.at(x,z),e=.07;
  const dx=(boundary.at(x+e,z).height-boundary.at(x-e,z).height)/(2*e),dz=(boundary.at(x,z+e).height-boundary.at(x,z-e).height)/(2*e),m=Math.hypot(dx,1,dz);
  return {groundHeight:p.height,normal:{x:-dx/m,y:1/m,z:-dz/m},surface:{traction:p.wet&&!p.bridge?.58:.9,stability:.96,impactHardness:p.wet&&!p.bridge?.30:.57}};
 };
 const engine={n:{motion:{submitIntent(){},commitMotionFrame(){},reset(){}}}},motion=createPlayerMotion(engine,{boundaryRadius:0,sample,travelFactor:(x,z)=>Math.min(pace(x,z),wildernessPace(boundary.at(x,z)))});
 const choose=z=>{
  if(z<=boundary.targetZ)return field.pathCenter(z,chapter===1&&z<-183?1:0);
  if(z<=entry[2])return boundary.connectorX(z);
  const j=road.findIndex(p=>p[2]<=z);if(j<1)return 0;
  const a=road[j-1],b=road[j],t=(z-a[2])/(b[2]-a[2]);return a[0]+t*(b[0]-a[0]);
 };
 const passage=field.crossing(chapter,chapter?-2:-1);
 const rows=[];let step=0,state=motion.getState(),maxStep=0,bridgeTicks=0;
 function to(goal,returning=false){
  let previous=state;
  while(returning?state.z<goal:state.z>goal){
   assert.ok(++step<40000,JSON.stringify({goal,state}));
   const e=choose(state.z+(returning?.7:-.7))-state.x;
   state=motion.tick({forward:!returning,backward:returning,left:e<-.37,right:e>.37,sprint:step%360<220},1/60);
   maxStep=Math.max(maxStep,Math.hypot(state.x-previous.x,state.z-previous.z));
   const w=boundary.at(state.x,state.z);
   if(Math.abs(state.z-passage.mid.z)<2&&w.bridge)bridgeTicks++;
   previous=state;
  }
  rows.push({goal,player:state,field:boundary.at(state.x,state.z)});
 }
 to(entry[2]+1);to(-101);to(passage.mid.z);to(passage.north.z-5);to(passage.mid.z,true);to(-92,true);
 for(const row of [rows[2],rows[4]]){
  assert.ok(row.field.wet&&row.field.bridge);assert.equal(row.field.route,chapter);
  assert.ok(row.player.y>row.field.waterHeight+.25);
 }
 assert.ok(maxStep<.13&&bridgeTicks>20);
 motion.reset();assert.ok(Math.hypot(motion.getState().x,motion.getState().z)<.001);
 fs.writeFileSync(dir+'/motion-'+chapter+'.json',JSON.stringify({pass:true,validation:'actual pinned Nexus Engine fixed-step locomotion with game surfaces; event publication stubbed, no browser or GPU claim',chapter,seed,bridgeTicks,steps:step,maxStep,rows,reset:motion.getState()},null,2));
});
