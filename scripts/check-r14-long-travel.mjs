import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {thicketTravel} from '../src/thicket-placement-kit.js';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary,wildernessPace} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json')),thickets=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
const choice=process.env.CHAPTERS?.split(',').map(Number)??[0,1];
for(const chapter of choice)test('4.3 km continuous pinned locomotion in '+data.regions[chapter].id,()=>{
 const region=data.regions[chapter],seed=data.seed+chapter*109,field=createWorldFields({seed,longPass:5}),path=region.routes[0].points,entry=path.at(-1);
 const boundary=sampleR9Boundary({limit:region.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
 const rawPace=thicketTravel(region,thickets[region.id]??{trees:[],shrubs:[]});
 const sample=(x,z)=>{
  const q=boundary.at(x,z),e=.07,dx=(boundary.at(x+e,z).height-boundary.at(x-e,z).height)/(2*e),dz=(boundary.at(x,z+e).height-boundary.at(x,z-e).height)/(2*e),m=Math.hypot(dx,1,dz);
  return {groundHeight:q.height,normal:{x:-dx/m,y:1/m,z:-dz/m},surface:{traction:q.wet&&!q.bridge?.58:.90,stability:.96,impactHardness:q.wet&&!q.bridge?.30:.57}};
 };
 // Real pinned game locomotion and contact functions; omit engine telemetry publication only.
 const engine={n:{motion:{submitIntent(){},commitMotionFrame(){},reset(){}}}};
 const mover=createPlayerMotion(engine,{sample,boundaryRadius:0,travelFactor:(x,z)=>Math.min(rawPace(x,z),wildernessPace(boundary.at(x,z)))});
 function center(z,route){
  if(z<=boundary.targetZ)return field.pathCenter(z,route);
  if(z<=entry[2])return boundary.connectorX(z);
  const j=path.findIndex(p=>p[2]<=z);if(j<1)return 0;
  const [a,b]=[path[j-1],path[j]];return a[0]+(b[0]-a[0])*(z-a[2])/(b[2]-a[2]);
 }
 const alternateWindow=chapter===1?[-705,-1030]:null;
 const branch=z=>alternateWindow&&z<alternateWindow[0]&&z>alternateWindow[1]?1:0;
 // This continuous alternate cue blends lateral intent at the ends instead of a jump.
 const line=(z,allowAlt)=>{const x=center(z,0);return allowAlt&&branch(z)?x+(center(z,1)-x)*Math.max(0,Math.min(1,(alternateWindow[0]-z)/32,(z-alternateWindow[1])/32)):x;};
 let p=mover.getState(),ticks=0,maxStep=0,length=0,maxDeviation=0;
 const reaches=[],crossed=new Set(),altCrossed=new Set(),districts=new Set();
 function follow(goal,back=false,alt=false){
  while(back?p.z<goal:p.z>goal){
   const prior=p,error=line(p.z+(back?.60:-.60),alt)-p.x;
   p=mover.tick({forward:!back,backward:back,left:error<-.27,right:error>.27,sprint:ticks%230<155},1/30);
   const q=boundary.at(p.x,p.z),delta=Math.hypot(p.x-prior.x,p.z-prior.z);
   maxStep=Math.max(maxStep,delta);length+=delta;
   maxDeviation=Math.max(maxDeviation,Math.abs(line(p.z,alt)-p.x));
   if(q.wet&&q.bridge){assert.ok(p.y>q.waterHeight+.14);crossed.add(q.riverBand);if(q.route===1)altCrossed.add(q.riverBand);}
   if(q.district)districts.add(q.district);
   assert.ok(++ticks<120000,'deadline '+JSON.stringify(p));assert.ok(p.y> -22&&Number.isFinite(p.z),'world/contact failure');
  }
  reaches.push({goal,returning:back,position:[p.x,p.y,p.z],grounded:p.grounded});
 }
 for(const z of [-120,-540,-1380,-2200,-3000,-3810,-4300])follow(z,false,true);
 const outboundDistance=length;follow(-4198,true);
 assert.ok(outboundDistance>4300&&crossed.size>=31&&maxStep<.205&&maxDeviation<3.9);
 if(chapter===1)assert.ok(altCrossed.size>=1);
 fs.mkdirSync('artifacts/r14-world',{recursive:true});
 fs.writeFileSync('artifacts/r14-world/continuous-'+chapter+'.json',JSON.stringify({chapter,seed,method:'actual pinned Nexus locomotion and contact functions with authored/procedural terrain, telemetry publication stub; not a browser/GPU test',hz:30,ticks,outboundDistance,totalDistance:length,maxStep,maxDeviation,crossed:[...crossed],alternateBridgeBands:[...altCrossed],districts:[...districts],reaches},null,2));
});
