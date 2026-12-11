import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {thicketTravel} from '../src/thicket-placement-kit.js';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary,wildernessPace} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createR13RouteSpec,createR13RouteProgress} from '../src/r13-world-route.js';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const thicket=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
for(const [chapter,region] of data.regions.entries())test('consecutive physical survey and camp report on '+region.id,()=>{
 const seed=data.seed+chapter*109,field=createWorldFields({seed}),road=region.routes[0].points,entry=road.at(-1);
 const boundary=sampleR9Boundary({limit:region.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
 const pace=thicketTravel(region,thicket[region.id]??{trees:[],shrubs:[]});
 const spec=createR13RouteSpec(region,{field,boundary,at:boundary.at},seed);
 const journey=createR13RouteProgress(spec),keys=new Set(),pressed=new Set();
 const sample=(x,z)=>{
  const p=boundary.at(x,z),e=.07;
  const dx=(boundary.at(x+e,z).height-boundary.at(x-e,z).height)/(2*e),dz=(boundary.at(x,z+e).height-boundary.at(x,z-e).height)/(2*e),m=Math.hypot(dx,1,dz);
  return {groundHeight:p.height,normal:{x:-dx/m,y:1/m,z:-dz/m},surface:{traction:p.wet&&!p.bridge?.58:.9,stability:.96,impactHardness:p.wet&&!p.bridge?.3:.57}};
 };
 // Exercise the actual pinned locomotion/contact functions but omit host telemetry publication.
 const engine={n:{motion:{submitIntent(){},commitMotionFrame(){},reset(){}}}};
 const motion=createPlayerMotion(engine,{boundaryRadius:0,sample,travelFactor:(x,z)=>Math.min(pace(x,z),wildernessPace(boundary.at(x,z)))});
 const center=z=>{
  if(z<=boundary.targetZ)return field.pathCenter(z);
  if(z<=entry[2])return boundary.connectorX(z);
  const j=road.findIndex(p=>p[2]<=z);if(j<1)return 0;
  const a=road[j-1],b=road[j],t=(z-a[2])/(b[2]-a[2]);return a[0]+t*(b[0]-a[0]);
 };
 let state=motion.getState(),step=0,maxStep=0;
 function advance(input={}){
  const before=state;
  state=motion.tick(input,1/60);step++;
  maxStep=Math.max(maxStep,Math.hypot(state.x-before.x,state.z-before.z));
  journey.update(state,1/60,pressed,keys);
  assert.ok(step<18000,'progress deadline: '+JSON.stringify(state));
 }
 const stages=[];
 for(const target of [...spec.stations,spec.report]){
  const returning=target===spec.report;
  while(returning?state.z<target.z-.55:state.z>target.z+.7){
   const e=center(state.z+(returning?.70:-.70))-state.x;
   advance({forward:!returning,backward:returning,left:e<-.38,right:e>.38,sprint:step%340<240});
  }
  if(target.kind==='steady'){for(let i=0;i<85;i++)advance();}
  if(target.kind==='shelter')keys.add('c');
  if(target.kind==='hold'){keys.add('e');for(let i=0;i<65;i++)advance();}else{pressed.add('e');advance();}
  const s=journey.state();stages.push({role:target.role,kind:target.kind,position:[state.x,state.y,state.z],phase:s.phase,completed:s.completed});
  keys.clear();pressed.clear();
 }
 assert.equal(journey.state().phase,'reported',JSON.stringify(stages));
 assert.ok(maxStep<.13);
 const dir='artifacts/r13-world';fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(dir+'/motion-'+chapter+'.json',JSON.stringify({chapter,seed,step,maxStep,stages,validation:'pinned fixed-step movement and surfaces from camp to wilderness and back; no browser/UI/host telemetry claim'},null,2));
});
