import {makeCoastalCues} from './coastal-cues.mjs';
import {buildLongshipFittingBatches,showLongshipFittingBatches} from './longship-fittings.mjs';
import {createThroatFallSheet} from './throat-fall-sheet.mjs';
import {castMouthDepth} from './mouth-depth-grid.mjs';
import {makeThroatDrain} from './throat-drain-fluid.mjs';
import {jawCupAt,CUP_DIVE_SECONDS} from './jaw-cup-timeline.mjs';
import {makeGiantBalance} from './giant-balance-physics.mjs';
import {batchRigidGiant} from './rigid-giant-batches.mjs';
import {coastRiseHeight,coastRiseProgress} from './coastal-rise.mjs';
import {shoulderActivity,shoulderHeight} from './coastal-shoulder.mjs';
import {THREE as T,makeLongshipKit,tide} from './factory.mjs';
import {makeWaveKit,bowlHeightAt,SEA_SKY_GLSL} from './wave-kit.mjs';
import {stepHelm} from './helm-r50.mjs';
import {COAST_SCALE,SHIP_SCALE,SHIP_RISE_SECONDS,shipPoolAt} from './ship-encounter.mjs';
import {makeCohesiveSerpent} from './cohesion-kit.mjs';
import {frostGiantKit} from '../assets/frost-march-kit.mjs';
import {FIT_GAPE,createIngress,hullSections,sweepFrame} from './ingress.mjs';
import {BOUNDARY,offshore,poolAt,surfaceOffset,fallStep,smooth,RISE_TIME} from './pool-attack.mjs';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.40,12500);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,preserveDrawingBuffer:new URL(location.href).searchParams.has('capture')});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
document.querySelector('#stage').append(renderer.domElement);
const sky=new T.Mesh(new T.SphereGeometry(1300,32,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:new T.Vector3(-.55,.22,-.76).normalize()}},vertexShader:`
varying vec3 n;void main(){n=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
uniform vec3 sun;varying vec3 n;
${SEA_SKY_GLSL}
void main(){vec3 q=normalize(n);float h=clamp(q.y*2.4,0.,1.);
vec3 c=seaSkyColor(q,sun);
gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
#include <colorspace_fragment>
}`.replace(' #include','\n#include')}));
sky.renderOrder=-4;scene.add(sky);
scene.add(new T.HemisphereLight(0xbad5d5,0x467d8e,2.05));
const sun=new T.DirectionalLight(0xffd3a1,2.9);sun.position.set(-65,45,40);scene.add(sun);
const rim=new T.DirectionalLight(0x8fdedc,1.35);rim.position.set(20,32,-32);scene.add(rim);
const water=makeWaveKit();scene.add(water.mesh);
const matchUrl=new URL(location.href),seedText=matchUrl.searchParams.get("seed")||"",roomSeed=matchUrl.searchParams.get("match")==="1"&&/^\d{1,10}$/.test(seedText)?Number(seedText)>>>0:undefined;
const model=makeLongshipKit(roomSeed===undefined?undefined:(roomSeed^137)>>>0);scene.add(model.root);
const worm=makeCohesiveSerpent({seed:roomSeed===undefined?511:(roomSeed^511)>>>0,axialSeed:roomSeed??511});
const axial=worm.axial;worm.root.scale.setScalar(SHIP_SCALE);scene.add(worm.root);
 worm.pose(1);worm.finishFrame();
 const mouthDepthGrid=castMouthDepth(T,worm);
 water.setMouthDepth(mouthDepthGrid);
 const throatFallSheet=createThroatFallSheet(T,worm);
 worm.pose(0);worm.finishFrame();
let ingress=createIngress({scale:SHIP_SCALE});const localPoint=new T.Vector3();
let longshipFittings=null;
const shipBox=new T.Box3().setFromObject(model.root,true);
const points=hullSections({minX:shipBox.min.x,maxX:shipBox.max.x,minY:shipBox.min.y,maxY:shipBox.max.y,minZ:shipBox.min.z,maxZ:shipBox.max.z});
let pool=null,liftY=0,liftV=0,sinkPitch=0,mouthGape=0,throatWave=0,committedAt=null,receipt=null,attempts=0;
let quest=false,giant=null,lead=null,bait=0,lastAxial=-1,rudder=0,helmHeel=0,stationaryGiantPhase=null;
const creatureScale=()=>quest?COAST_SCALE:SHIP_SCALE;
const waterLift=(x,z,p)=>p?.physics?surfaceOffset(x,z,p.physics):p?.mode==='bowl'?bowlHeightAt(x,z,p,mouthDepthGrid):surfaceOffset(x,z,p);
const qCenter={x:-65,z:330};
const lurePoint=Object.freeze({x:qCenter.x,z:qCenter.z-150});
const leeBuoy=Object.freeze({x:459,z:347});
const questView=Object.freeze({side:178,back:520,height:268,lookY:225});
const coastOpening=Object.freeze({side:55,back:218,height:43,lookY:354,fov:67,start:18,end:125});
const openingBoatRay=new T.Vector3(),openingGiantRay=new T.Vector3(),openingAim=new T.Vector3();
function coastOpeningAim(eye){
 openingBoatRay.set(x,6,z).sub(eye).normalize();
 openingGiantRay.set(lead.x,coastOpening.lookY,lead.z).sub(eye).normalize();
 return openingAim.copy(openingBoatRay).addScaledVector(openingGiantRay,1.05).normalize().multiplyScalar(325).add(eye);
}
function setCoastFov(next){
 if(camera.fov!==next){camera.fov=next;camera.updateProjectionMatrix();}
}
// Ease the side offset inward on portrait screens to keep the ship in frame.
const questViewSide=(aspect)=>Math.min(questView.side,Math.max(-100,(aspect-.48)*420));
const boots=[],footCue=[{x:0,z:0,width:1,length:1,strength:0},{x:0,z:0,width:1,length:1,strength:0}];
const support=[true,true],bootPoint=new T.Vector3();
const giantBalance=makeGiantBalance(), giantBounds=new T.Box3(), giantPeakBounds=new T.Box3(), giantBoundsOrigin=new T.Vector3(), giantBoundsOffset=new T.Vector3();
let balancePose=null, giantBoxCached=false;
function resetGiantBalance(){giantBalance.reset();giant?.resetPhysics();balancePose=null;giantBoxCached=false;stationaryGiantPhase=null;}
function giantShape(){
 if(giant)return giant;
 giant=frostGiantKit(50,1,{variant:2}).build();
 const still={forward:0,lift:0,contact:true};giant.pose({left:still,right:still,phase:0});stationaryGiantPhase=0;
 giant.root.traverse(o=>{
  if(o.name!=='Heel and forefoot'||!o.isMesh)return;
  o.geometry.computeBoundingBox();
  const bounds=o.geometry.boundingBox;
  boots.push({mesh:o,sole:bounds.min.y});
 });
 batchRigidGiant(giant.root);
 scene.add(giant.root);
 return giant;
}
function beginQuest(){
 if(matchMode)return;quest=true;enter('sail');
 const g=giantShape();g.root.visible=true;lead={x:-176,z:334,step:0,caught:false};
 // The deck shortcut bypasses the sea menu. Open already framed in the
 // coastal chase view instead of showing the ship-scale menu camera first.
 camera.position.set(x-coastOpening.side,coastOpening.height,z-coastOpening.back);
 target.copy(coastOpeningAim(camera.position));setCoastFov(coastOpening.fov);camera.lookAt(target);
 water.prewarmCoastal(()=>renderer.compile(scene,camera));
 setLog('Head for the pale offshore marker · W / ↑ sail · A / D steer');
}
const marker=new T.Mesh(new T.RingGeometry(15,17,48),new T.MeshBasicMaterial({color:0xa9e1d0,transparent:true,opacity:.75,side:T.DoubleSide}));
marker.rotation.x=-Math.PI/2;marker.position.set(lurePoint.x,1.9,lurePoint.z);marker.visible=false;scene.add(marker);
// Settle the last moving pose into the rise brace; the path, underlying
// pool clock and strike pose are unchanged.
const giantBraceSeconds=1.15;
const giantWadeBlend=()=>state==='sail'?1:state==='rise'?1-smooth(phase/giantBraceSeconds):0;
function paceGiant(dt,advance=true){
 if(!quest||!lead||!giant)return;
 const towards=Math.atan2(qCenter.x-lead.x,qCenter.z-lead.z);
 if(advance&&bait>0&&state==='sail'){
  const dist=Math.hypot(qCenter.x-lead.x,qCenter.z-lead.z),m=Math.min(dist,3.34*dt);
  lead.x+=Math.sin(towards)*m;lead.z+=Math.cos(towards)*m;lead.step+=m/210.5;
 }
 const stride=bait>0?giantWadeBlend():0;
 const f=(p)=>({forward:stride*Math.cos(p*Math.PI)*22,lift:stride*Math.max(0,Math.sin(p*Math.PI))*12,contact:stride<=0||Math.sin(p*Math.PI)<=0});
 const left=f(lead.step),right=f(lead.step+1);support[0]=left.contact;support[1]=right.contact;
 // The sail idle and post-brace strike repeat the same planted pose.
 // Keep roots moving with the pool, but solve bones only on a pose change.
 const basePose={left,right,phase:lead.step};
 giant.root.rotation.y=towards;
 giant.root.position.set(lead.x,3+liftY,lead.z);
 giant.root.visible=!lead.caught;
 if(state==='sail'){
  if(balancePose)resetGiantBalance();
  if(stride!==0||stationaryGiantPhase!==lead.step){giant.pose(basePose);stationaryGiantPhase=stride===0?lead.step:null;}
  return;
 }
 // Keep the original unposed ingress capsule independent from the display bones.
 // Relative motion still comes from the original analytic lifting/falling sea.
 if(state==='strike'&&!giantBoxCached){
  giant.physics(null,basePose);giant.root.updateMatrixWorld(true);
  giantPeakBounds.setFromObject(giant.root);giantBoundsOrigin.copy(giant.root.position);giantBoxCached=true;
 }
 const dx=Math.sin(towards),dz=Math.cos(towards),probeSpan=41, sx=(a,b)=>waterLift(lead.x+dx*a+dz*b,lead.z+dz*a-dx*b,pool);
 const slope=(sx(probeSpan,0)-sx(-probeSpan,0))/(2*probeSpan),bank=(sx(0,probeSpan)-sx(0,-probeSpan))/(2*probeSpan);
 const lip=pool?.lipY??-52, clearanceGuard=state==='rise'?1:smooth((liftY+3-lip+25)/100);
 balancePose=giantBalance.advance(dt,{state,drain:pool?.physics?.drain??pool?.drain??0,progress:phase/RISE_TIME,slope,bank,verticalVelocity:liftV,clearanceGuard});
 giant.physics(balancePose,basePose);support[0]=balancePose.plant[0];support[1]=balancePose.plant[1];
}
const mouthWidthWorld=()=>worm.aperture().halfWidth*2*creatureScale();
function configureMouth(g,wave=0){mouthGape=g;throatWave=wave;worm.pose(g,wave);}
let beat=jawCupAt('menu',0,RISE_TIME,true), circling=false;
const drains=[makeThroatDrain(),makeThroatDrain({coast:true})];
let cupFluid=null;
function swimPose(t,diving=0){
 const scale=creatureScale(),forwardX=Math.sin(heading),forwardZ=Math.cos(heading);
 const t0=t*.82,lane=Math.sin(t0),inward=smooth(diving);
 const sx=quest?qCenter.x+lane*211:x+forwardX*365+forwardZ*(lane*151+44);
 const sz=quest?qCenter.z+185+Math.cos(t0)*62:z+forwardZ*365-forwardX*(lane*151+44);
 const anchor=pool?{x:pool.anchorX??pool.x,z:pool.anchorZ??pool.z}:quest?qCenter:{x,z};
 worm.root.position.set(sx+(anchor.x-sx)*inward,-((quest?47:49)+104*inward)*scale,sz+(anchor.z-sz)*inward);
 worm.root.rotation.set(-.08-inward*1.32,(quest?1.4:heading+1.4)+.42*Math.cos(t0),.074*Math.sin(t0*1.51)*(1-inward),'YXZ');
 worm.root.visible=true;
}
function attackPose(t,dt=0){
 if(!pool)return;
 const size=creatureScale(),fit=quest?RISE_TIME:SHIP_RISE_SECONDS,old=quest?poolAt(state,phase):shipPoolAt(state,phase);
 beat=jawCupAt(state,phase,fit,quest);
 const high=quest?86:49;
 if(state==='strike'){
  cupFluid=drains[quest?1:0].advance(dt);
  const a=smooth(phase/3.45), lipEnd=quest?16:11, top=high+(quest?9:11);
  beat={...beat,lip:top+(lipEnd-top)*a,water:high*cupFluid.remaining,waterAtRim:high*cupFluid.h[6],throatEmpty:cupFluid.open,liquidRemaining:cupFluid.remaining};
 }
 const anchorX=pool.anchorX??pool.x,anchorZ=pool.anchorZ??pool.z,yaw=Math.PI+.16;
 worm.root.position.set(anchorX,beat.lip-FIT_GAPE.z*size,anchorZ);
 worm.root.rotation.set(-Math.PI/2,yaw,0,'YXZ');
 const c=worm.root.localToWorld(localPoint.set(0,FIT_GAPE.centerY,FIT_GAPE.z));
 const axes={halfX:50*size*.89,halfZ:42.5*size*.92,heading:yaw,rounded:true};
 const dynamic = quest
   ? {...old,radius:old.radius, lift:state==='strike'?beat.water:beat.water, drain:beat.swallow, mode:'bowl',...axes,
      height:beat.water,fill:.95*beat.fill,drainDepth:48,physics:{...old,x:anchorX,z:anchorZ}}
   : {...old, ...axes,lift:beat.water,height:beat.water,drain:beat.swallow,fill:.98*beat.fill};
 pool={...dynamic,x:c.x,z:c.z,anchorX,anchorZ,lipY:beat.lip,visible:beat.jawVisible?1:0};
 if(cupFluid&&state==='strike'){pool.fluid=cupFluid;pool.fluidPeak=high;pool.fluidScale=size;pool.authorityDrain=beat.swallow;pool.drain=1-cupFluid.remaining;}
 if(state==='rise'){
  configureMouth(beat.gape);
  if(phase<CUP_DIVE_SECONDS){if(circling)swimPose(t,beat.dive);else worm.root.visible=false;}
  else {circling=false;worm.root.visible=beat.jawVisible;}
 }else worm.root.visible=beat.jawVisible;
}
function measureIngress(t){
 // Ingress uses only the ship/serpent roots; worldToLocal updates the
 // serpent root itself. Giant bounds still update the full posed subtree.
 if(!quest)model.root.updateWorldMatrix(true,false);
 let hull;
 if(quest&&giant){
  const box=giantBoxCached?giantBounds.copy(giantPeakBounds).translate(giantBoundsOffset.copy(giant.root.position).sub(giantBoundsOrigin)):giantBounds.setFromObject(giant.root);
  hull=Object.fromEntries(['bow','midship','stern'].map((id,i)=>{
   const y=[box.min.y,(box.min.y+box.max.y)*.5,box.max.y][i];
   return [id,[[box.min.x,y,box.min.z],[box.max.x,y,box.min.z],[box.min.x,y,box.max.z],[box.max.x,y,box.max.z],[(box.min.x+box.max.x)/2,y,(box.min.z+box.max.z)/2]].map(v=>worm.root.worldToLocal(localPoint.fromArray(v)).toArray())];
  }));
 }else hull=Object.fromEntries(Object.entries(points).map(([id,vs])=>[id,vs.map(v=>worm.root.worldToLocal(localPoint.fromArray(v).applyMatrix4(model.root.matrixWorld)).toArray())]));
 return ingress.step(sweepFrame(hull,worm.aperture(),t));
}
const launch=document.querySelector('#launch'),start=document.querySelector('#title'),ending=document.querySelector('#end'),helm=document.querySelector('#helm'),log=document.querySelector('#log');
const leeGuide=document.querySelector('#lee-guide'), buoyProject=new T.Vector3();
function updateLeeGuide(){
 const canSteer=quest&&bait>0&&marker.visible&&(state==='sail'||state==='rise');
 if(!canSteer){leeGuide.hidden=true;return;}
 // The buoy itself remains the world-space source. When it is already
 // readable in-frame, there is no duplicate cue.
 camera.updateMatrixWorld();
 buoyProject.copy(marker.position).project(camera);
 const {x,y,z}=buoyProject;
 if(!Number.isFinite(x+y+z)){leeGuide.hidden=true;return;}
 const ahead=z<1;
 if(ahead&&Math.abs(x)<=.95&&Math.abs(y)<=.91){leeGuide.hidden=true;return;}
 const dx=(ahead?x:-x)*innerWidth/2,dy=(ahead?-y:y)*innerHeight/2;
 const hx=Math.max(20,innerWidth/2-66),hy=Math.max(20,innerHeight/2-115);
 const scale=1/Math.max(1e-6,Math.abs(dx)/hx,Math.abs(dy)/hy);
 leeGuide.style.setProperty('--cue-x',Math.round(innerWidth/2+dx*scale)+'px');
 leeGuide.style.setProperty('--cue-y',Math.round(innerHeight/2+dy*scale)+'px');
 leeGuide.style.setProperty('--cue-angle',Math.atan2(dy,dx)+'rad');
 leeGuide.hidden=false;
}
const seaSound=makeCoastalCues(),soundButton=document.querySelector('#coast-sound');
let soundWanted=false,soundClick=0;
function paintSound(){
 const on=seaSound.isEnabled();soundButton.setAttribute('aria-pressed',String(on));soundButton.textContent=on?'Sea sound: on':'Sea sound: off';
}
soundButton.addEventListener('click',async()=>{
 if(!quest||soundButton.hidden)return;
 const click=++soundClick;soundWanted=!soundWanted;
 const on=await seaSound.setEnabled(soundWanted);
 if(click!==soundClick)return;
 soundWanted=on;paintSound();
});
window.addEventListener('pagehide',()=>seaSound.stop());
document.addEventListener('visibilitychange',()=>{if(document.hidden)seaSound.stop()});
const input=new Set(),v=new T.Vector3(),target=new T.Vector3(),clock={t:0};
let state='menu',distance,heading,vel,x,z,phase,mark,shown,hits,lastReal=performance.now();
const matchMode=new URL(location.href).searchParams.get('match')==='1';
let matchRole=null,matchSample=null,lastMatchFrame=-1,matchGeneration=0,netControls={thrust:false,left:false,right:false};
const controls={KeyW:'thrust',ArrowUp:'thrust',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
function down(e){if(matchMode)return;if(!controls[e.code]||!['sail','rise'].includes(state))return;e.preventDefault();input.add(controls[e.code]);}
function up(e){if(matchMode)return;if(controls[e.code])input.delete(controls[e.code]);}
window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',()=>input.clear());
for(const b of helm.querySelectorAll('button')){
 const on=e=>{if(matchMode)return;e.preventDefault();b.setPointerCapture(e.pointerId);input.add(b.dataset.control)};
 const off=()=>input.delete(b.dataset.control);
 b.addEventListener('pointerdown',on);for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,off);
}
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),ease=t=>{t=clamp(t);return t*t*(3-2*t)};
function setLog(s){if(log.textContent!==s)log.textContent=s;}
function enter(p){
 seaSound.reset();soundButton.hidden=!quest||p==='menu'||!seaSound.available();
 if(quest&&!longshipFittings)longshipFittings=buildLongshipFittingBatches(model.root,scene);
 if(longshipFittings)showLongshipFittingBatches(longshipFittings,quest);
 state=p;water.setCoastalHorizon(quest);water.clear();model.root.visible=true;worm.root.visible=false;configureMouth(0);worm.root.scale.setScalar(creatureScale());ingress=createIngress({scale:creatureScale()});lastAxial=-1;rudder=helmHeel=0;pool=null;liftY=liftV=sinkPitch=0;committedAt=receipt=null;attempts=0;bait=0;lead=null;marker.visible=false;if(giant){giant.root.visible=false;giant.physics(null,{left:{forward:0,lift:0,contact:true},right:{forward:0,lift:0,contact:true},phase:0});}resetGiantBalance();circling=false;cupFluid=null;drains.forEach(d=>d.reset());beat=jawCupAt('menu',0,RISE_TIME,quest);distance=heading=vel=x=z=phase=hits=0;shown=false;input.clear();leeGuide.hidden=true;
 marker.position.set(lurePoint.x,1.9,lurePoint.z);marker.material.color.setHex(0xa9e1d0);
 start.hidden=matchMode||p!=='menu';ending.hidden=true;helm.hidden=matchMode||p==='menu';log.hidden=p==='menu';
 camera.position.set(-17,11,-29);target.set(0,5,20);setCoastFov(55);camera.lookAt(target);
 setLog('Sail into the open sea · W / ↑ · Steer with A / D');
}
launch.addEventListener('click',()=>{quest=false;enter('sail')});
document.querySelector('#vanguard').addEventListener('click',beginQuest);
document.querySelector('#restart').addEventListener('click',()=>{if(!matchMode){if(quest)beginQuest();else enter('sail');return;}if(matchRole==='host'){matchGeneration++;enter('sail');}});
function resize(){
 const exact=new URL(location.href).searchParams.has('capture');
 renderer.setPixelRatio(exact?1:Math.min(devicePixelRatio||1,1.35));renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();enter('menu');
function applyShipPose(t,intake=null,coast=0,outerRise=0){
 const roll=pool&&!quest?pool.drain:0,dx=Math.sin(heading),dz=Math.cos(heading);
 const center=tide(x,z,t),front=tide(x+dx*7.25,z+dz*7.25,t),astern=tide(x-dx*7.25,z-dz*7.25,t);
 const starboard=tide(x+dz*2.8,z-dx*2.8,t),port=tide(x-dz*2.8,z+dx*2.8,t);
 const support=state==='rise'&&!quest?pool:null;
 const localOuter=(px,pz)=>(coast?shoulderHeight(px,pz,intake,coast):0)+(outerRise?coastRiseHeight(px,pz,outerRise,intake):0);
 const hf=localOuter(x+dx*7.25,z+dz*7.25),ha=localOuter(x-dx*7.25,z-dz*7.25),hc=localOuter(x,z);
 const hs=localOuter(x+dz*2.8,z-dx*2.8),hp=localOuter(x-dz*2.8,z+dx*2.8);
 const crest=support?waterLift(x+dx*7.25,z+dz*7.25,support)-waterLift(x-dx*7.25,z-dz*7.25,support):0;
 const bank=support?waterLift(x+dz*2.8,z-dx*2.8,support)-waterLift(x-dz*2.8,z+dx*2.8,support):0;
 const trim=clamp(Math.atan2(astern-front-crest-(hf-ha),14.5),-.28,.28),heel=clamp(Math.atan2(starboard-port+bank+(hs-hp),5.6)+helmHeel,-.30,.30);
 model.root.position.set(x,center*.6+(front+astern)*.2+.46+(quest?hc*.6+(hf+ha)*.2:liftY),z);
 model.root.rotation.set(trim*(1-roll)+.012*Math.sin(t*1.08)+(quest?0:sinkPitch),heading,heel*(1-roll)+.016*Math.sin(t*.83)-.18*roll,'YXZ');
}
function simulate(dt){
 clock.t+=dt;const t=clock.t;
 if(state==='sail'||state==='rise'){
  const has=k=>matchMode?Boolean(netControls[k]):input.has(k);
  const next=stepHelm({x,z,heading,vel,rudder,heel:helmHeel},{thrust:has('thrust'),left:has('left'),right:has('right')},dt,{disturbance:state==='rise'?.42:0});
  ({x,z,heading,vel,rudder}=next);helmHeel=next.heel;distance+=next.travel;
  if(quest&&lead&&state==='sail'){
   if(!bait&&offshore({x,z})&&Math.hypot(x-lurePoint.x,z-lurePoint.z)<49){
    bait=1;seaSound.cue('bait');setLog('The giant saw you. Hold W and steer left (A) toward the green buoy.');
   }
   paceGiant(dt);
  }
  if(state==='sail'){
   beat=jawCupAt('sail',0,RISE_TIME,quest);
   circling=quest?bait>0&&lead&&Math.hypot(lead.x-qCenter.x,lead.z-qCenter.z)<61:z>BOUNDARY-60;
   if(circling)swimPose(t);
   else worm.root.visible=false;
  }
  const readyQuest=quest&&bait>0&&lead&&Math.hypot(lead.x-qCenter.x,lead.z-qCenter.z)<11;
  if(state==='sail'&&(readyQuest||!quest&&offshore({x,z}))){
   state='rise';phase=0;pool=quest?{...qCenter}:{x:x+Math.sin(heading)*29,z:z+Math.cos(heading)*29};mark={x,z};
   shown=true;attempts++;setLog(quest?'The serpent dove. Keep steering left toward the green buoy.':'The serpent dove under the ship.');
  }
  if(state==='rise'){
   const last=phase;phase+=dt;attackPose(t);
   if(last<CUP_DIVE_SECONDS&&phase>=CUP_DIVE_SECONDS){if(quest)seaSound.cue('rise');setLog(quest?'The serpent is lifting the water in its jaws. Head left for the green buoy.':'The jaws rise with a cup of seawater.');}
   liftY=waterLift(quest?lead.x:x,quest?lead.z:z,pool);paceGiant(dt,false);
   if(phase>=(quest?RISE_TIME:SHIP_RISE_SECONDS)){state='strike';phase=0;if(quest)seaSound.cue('drain');helm.hidden=true;input.clear();liftV=0;ingress.reset();setLog('The jaws have reached the peak. Water is falling into the throat.');}
  }
 }
 if(state==='strike'){
  phase+=dt;attackPose(t,dt);
  const oldX=x,oldZ=z,attraction=Math.min(.19,.035+.14*(pool.authorityDrain??pool.drain));
  if(!quest){x+=(pool.x-x)*Math.min(1,attraction*dt);z+=(pool.z-z)*Math.min(1,attraction*dt);}
  vel=Math.min(16,Math.hypot(x-oldX,z-oldZ)/Math.max(dt,.001));
  const physicalDrain=quest?(pool.physics?.drain??pool.drain):(pool.authorityDrain??pool.drain);
  const f=fallStep({y:liftY,dy:liftV},waterLift(quest?lead.x:x,quest?lead.z:z,pool),dt,sinkPitch,physicalDrain);
  if(quest&&committedAt!==null)liftV=Math.max(-44,f.dy);else liftV=f.dy;liftY=f.y;sinkPitch=.62*smooth((pool.drain-.15)/.48);
  const closing=committedAt===null?0:smooth((t-committedAt-.75)/2.55);
  configureMouth(Math.max(.01,Math.min(1,beat.gape-closing*.98)),committedAt===null?0:clamp((t-committedAt-.31)/2.35,0,1));
  applyShipPose(t);paceGiant(dt,false);
  if(!hits&&committedAt===null){
   receipt=measureIngress(t);
   if(receipt.committed!==null)committedAt=receipt.committed;
  }
  if(committedAt!==null)receipt=ingress.inspect(t);
  if(!hits&&committedAt!==null&&t-committedAt>=(quest?.48:.9)){
   hits=1;if(quest){lead.caught=true;giant.root.visible=false;setLog('The serpent took the lead giant.');}else{model.root.visible=false;setLog('The sea closes.');}
  }
  if(hits&&t-committedAt>3.2){state='end';phase=0;ending.hidden=false;log.hidden=true;
   ending.querySelector('h1').innerHTML=quest?'The vanguard<br>breaks.':'The sea<br>closes.';
   ending.querySelector('.lede').textContent=quest?'Your ship survived. The serpent took the lead Frost Giant.':'Your ship is gone. The waters will not let you leave this way.';
   document.querySelector('#restart').focus();
  }
  // A failed physical approach cannot produce a timed swallow. Restore navigation for a re-approach.
  if(!hits&&committedAt===null&&phase>(quest?20:13)){x=mark.x;z=BOUNDARY-35;state='sail';phase=0;liftY=liftV=sinkPitch=0;pool=null;cupFluid=null;drains.forEach(d=>d.reset());worm.root.visible=false;helm.hidden=matchMode;setLog('The opening missed. Steer out again.');}
 }else if(state==='end'){
  phase+=dt;worm.root.position.y-=dt*11;configureMouth(.018);
  if(pool?.fluid){cupFluid=drains[quest?1:0].advance(dt);pool.fluid=cupFluid;pool.lipY=worm.root.position.y+FIT_GAPE.z*creatureScale();pool.drain=1-cupFluid.remaining;pool.lift=(quest?86:49)*cupFluid.remaining;pool.height=pool.lift;}
  if(phase>4)worm.root.visible=false;
 }
}
// Render-only contact: do not feed this foam/normal cue back into displacement,
 // helm, ingress, or quest state. Use the transformed boot, not the actor origin.
function sampleBootContact(t){
 for(const cue of footCue)cue.pressure=cue.strength=cue.lift=0;
 const blend=balancePose?Math.max(giantWadeBlend(),(1-balancePose.drive)*.62*balancePose.blend):giantWadeBlend();
 if(!quest||!giant?.root.visible||blend<=0||boots.length!==2)return null;
 const footprint=giant.contactFoot();
 for(let i=0;i<2;i++){
  const {mesh,sole}=boots[i],cue=footCue[i];
  mesh.localToWorld(bootPoint.set(0,sole,footprint.centre));
  const wet=tide(bootPoint.x,bootPoint.z,t)+(pool?.fluid?bowlHeightAt(bootPoint.x,bootPoint.z,pool,mouthDepthGrid):waterLift(bootPoint.x,bootPoint.z,pool))-bootPoint.y;
  cue.x=bootPoint.x;cue.z=bootPoint.z;cue.width=footprint.width;cue.length=footprint.length;
  // The planted sole is 3 m above mean sea level, even though the full
  // actor bound extends underwater. Lift a small contact swell around the
  // real sole rather than sinking the skeleton or altering the encounter tide.
  const nearLift=support[i]?clamp(1.25-wet,0,5):0;
  cue.lift=nearLift*blend;
  cue.pressure=support[i]?smooth((wet+nearLift+.25)/1.55)*blend:0;
  cue.strength=smooth((wet+nearLift+.35)/1.60)*(support[i]?1:.30)*blend;
 }
 return footCue;
}
function seaIntake(strike,d){
 if(!worm.root.visible||!pool||!strike)return null;
 const a=worm.aperture();
 const center=worm.root.localToWorld(localPoint.set(a.x??0,a.centerY,a.z));
 return {x:center.x,z:center.z,halfX:a.halfWidth*creatureScale(),halfZ:(a.yMax-a.yMin)*creatureScale()*.5,heading:worm.root.rotation.y,drain:d};
}
function render(dt){
 const t=clock.t;
 const strike=state==='strike',rising=state==='rise',d=pool?.drain??0,dx=Math.sin(heading),dz=Math.cos(heading);
 const intake=seaIntake(strike||state==='end'&&cupFluid?.remaining>.022,d),coastActivity=quest&&pool?.mode!=='bowl'?shoulderActivity(intake):0;
 const outerRise=quest&&pool?.mode!=='bowl'?coastRiseProgress(state,phase):0;
 applyShipPose(t,intake,coastActivity,outerRise);
 if(quest){
  marker.visible=state==='sail'||rising;
  const where=bait?leeBuoy:lurePoint;
  marker.position.set(where.x,tide(where.x,where.z,t)+1.9,where.z);
  marker.material.color.setHex(bait?0xb7f5a1:0xa9e1d0);
 }
 model.sail.scale.set(1,1,1+.08*Math.sin(t*2.3));
 const heightCue=smooth(Math.max(0,pool?.lift??liftY)/(quest?86:49));
 const close=quest&&lead&&!bait&&state==='sail'?1-smooth((distance-coastOpening.start)/(coastOpening.end-coastOpening.start)):0;
 const cupFrame=!quest?(rising?smooth((beat.rise-.10)/.54):strike?1-smooth(phase/2.4):0):0;
 const back=quest?questView.back+(coastOpening.back-questView.back)*close:strike?148:rising?33+86*heightCue:33;
 const side=quest?questViewSide(camera.aspect)+(coastOpening.side-questViewSide(camera.aspect))*close:strike?67:rising?16+38*heightCue:16;
 setCoastFov(55+(coastOpening.fov-55)*close);
 const damp=1-Math.exp(-dt*(state==='menu'?2.0:3.2));
 const vantage=quest?questView.height+(coastOpening.height-questView.height)*close:strike?108+42*(1-d):rising?24+liftY+58*heightCue:13;
 // Hand off the actively steered chase framing only when the authored pool
 // starts to rise. A steady, aspect-fitted view keeps the boat, giant and
 // waterline together through the strike without changing any simulation.
 // On the instructed port escape, keep the camera on the seaward
 // survey line before the rotating chase arm can cross the giant.
 const portView=quest&&bait?smooth((x+78)/118):0;
 const reveal=quest&&lead?Math.max(portView,rising?smooth(phase/4.2):strike||state==='end'?1:0):0;
 // Give the cleared port boat some room on narrow screens without
 // changing the ordinary hold framing or desktop reveal.
 const portraitPort=portView*smooth((1.08-camera.aspect)/.52);
 const coastBack=790+Math.max(0,1.35-camera.aspect)*630+330*portraitPort;
 const revealFocusX=qCenter.x+(x-qCenter.x)*.26*portraitPort;
 v.set(x-dx*(back+48*cupFrame)-dz*(side+45*cupFrame),vantage+47*cupFrame,z-dz*(back+48*cupFrame)+dx*(side+45*cupFrame));
 if(reveal){v.x+=(qCenter.x+158-v.x)*reveal;v.y+=(365+heightCue*25-v.y)*reveal;v.z+=(qCenter.z-coastBack-v.z)*reveal;}
 camera.position.lerp(v,damp);
 v.set(quest&&lead?lead.x:strike&&pool?pool.x:x+dx*8,quest&&lead?Math.max(-18,questView.lookY+liftY):strike?(hits?-9:Math.min(68,Math.max(9,model.root.position.y*.67))):3+Math.max(0,liftY),quest&&lead?lead.z:strike&&pool?pool.z:z+dz*20);
 if(close>0)v.lerp(coastOpeningAim(camera.position),close);
 if(reveal){v.x+=(revealFocusX-v.x)*reveal;v.y+=(194+Math.max(0,liftY)*.56-v.y)*reveal;v.z+=(qCenter.z-12-v.z)*reveal;}
 target.lerp(v,damp);camera.lookAt(target);updateLeeGuide();
 sky.position.copy(camera.position);water.mesh.position.set(Math.round(x/50)*50,0,Math.round(z/50)*50);
 if(worm.root.visible&&(t-lastAxial>.065||t<lastAxial)){axial.pose({time:t,drive:.53,bend:circling?Math.sin(t*.47)*.34:.22,lod:'far'});lastAxial=t;}
 water.tick(t,{x,z,heading,speed:vel,active:model.root.visible&&['sail','rise'].includes(state),pool:state==='end'&&(!cupFluid||cupFluid.remaining<.022)?null:pool,intake,coastActivity,outerRise,feet:sampleBootContact(t),feetHeading:giant?.root.rotation.y??0});
 if(worm.root.visible)worm.finishFrame();
 throatFallSheet.pose({t,pool,mouthGape,waterAt:(x,z)=>tide(x,z,t)+bowlHeightAt(x,z,pool,mouthDepthGrid)});
 renderer.render(scene,camera);
}
let capturePaused=false;
const reviews=new URL(location.href).searchParams;
if(!matchMode&&reviews.has('review')&&reviews.has('capture')) window.rojSerpentCapture={
 freeze(on=true){capturePaused=!!on;render(0);const gl=renderer.getContext();gl.finish();return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getError()];},
 advance(seconds){if(!capturePaused)return false;const n=Math.floor(clamp(seconds,0,75)*30);for(let i=0;i<n;i++)simulate(1/30);render(.8);return n;}
};
function loop(ms){
 if(capturePaused){lastReal=ms;requestAnimationFrame(loop);return;}
 const dt=Math.max(.001,Math.min(.12,(ms-lastReal)/1000));lastReal=ms;
 if(!capturePaused&&!matchMode)simulate(dt);
 else if(!capturePaused&&!matchRole)clock.t+=dt;
 render(dt);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
let hostWall=performance.now(),hostCarry=0;
if(matchMode)setInterval(()=>{
 const now=performance.now();
 if(matchRole!=='host'){hostWall=now;hostCarry=0;return;}
 hostCarry=Math.min(1.25,hostCarry+(now-hostWall)/1000);hostWall=now;
 // Rendering cadence does not own the shared simulation. Catch up bounded fixed ticks
 // after an unfocused tab is woken; never run a huge single-step tunnel-through.
 for(let n=0;n<38&&hostCarry>=1/30;n++){simulate(1/30);hostCarry-=1/30;}
},33);
if(!matchMode&&reviews.get('objective')==='vanguard')document.getElementById('vanguard').focus();
if(new URL(location.href).searchParams.has('review'))window.rojSerpentRead=()=>({state,phase,distance,x,z,heading,vel,seen:shown,visible:worm.root.visible,shipVisible:model.root.visible,mouthWidth:mouthWidthWorld(),serpentScale:creatureScale(),helmHeel,rudder,opening:worm.aperture(),intent:state,seaBeat:beat,fallSheet:throatFallSheet.inspect(),swimming:circling,creatureFacingUp:Math.abs(worm.root.rotation.x+Math.PI/2)<.01,pool,liftY,quest,lead,bait,ingress:receipt,attempts,giantBalance:quest&&balancePose?balancePose:null,swallows:hits,wake:water.wake(),drawing:[renderer.domElement.width,renderer.domElement.height]});

if(matchMode){
 document.querySelector('#vanguard').style.display='none';
 log.hidden=false;setLog('Waiting for the crew…');
 const restart=document.querySelector('#restart');
 const syncUi=()=>{
  start.hidden=true;helm.hidden=true;ending.hidden=state!=='end';log.hidden=state==='end';
  restart.hidden=matchRole!=='host';
  if(state==='sail')setLog('Crew aboard · W / ↑ sail · A / D steer');
  else if(state==='rise')setLog('The sea is lifting. Keep hold of the helm.');
  else if(state==='strike')setLog(hits?'The sea closes.':'The jaws have reached the peak. Water is falling into the throat.');
 };
 const allowed=new Set(['sail','rise','strike','end']);
 function readPeerCupFluid(f){
  if(!f||!Array.isArray(f.h)||f.h.length!==7||!Array.isArray(f.adv)||f.adv.length!==7)return null;
  const inRange=(n,a,b)=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
  if(!f.h.every(n=>inRange(n,0,1.4))||!f.adv.every(n=>inRange(n,-8,20))||
     !inRange(f.remaining,0,1.001)||!inRange(f.swallowed,0,1.001)||!inRange(f.time,0,120)||
     !inRange(f.open,0,1)||!inRange(f.inflow,0,2))return null;
  return {h:[...f.h],adv:[...f.adv],remaining:f.remaining,swallowed:f.swallowed,time:f.time,open:f.open,inflow:f.inflow};
 }
 window.rojMatch=Object.freeze({
  start(role){
   if(role!=='host'&&role!=='guest')return false;
   if(matchRole===role)return true;
   matchRole=role;lastMatchFrame=-1;matchSample=null;matchGeneration=0;clock.t=0;netControls={thrust:false,left:false,right:false};
   enter('sail');syncUi();return true;
  },
  setInput(value){
   if(matchRole!=='host')return;
   netControls={thrust:!!value?.forward&&!value?.back,left:!!value?.left,right:!!value?.right};
  },
  read(){
   return {game:'roj-sea',v:1,round:matchGeneration,t:clock.t,state,phase,distance,x,z,heading,vel,hits,shown,
    shipVisible:model.root.visible,serpentVisible:worm.root.visible,pool,liftY,sinkPitch,helmHeel,rudder,receipt,
    serpent:{x:worm.root.position.x,y:worm.root.position.y,z:worm.root.position.z,rx:worm.root.rotation.x,ry:worm.root.rotation.y,rz:worm.root.rotation.z,jaw:mouthGape,throatWave}};
  },
  apply(data){
   if(matchRole!=='guest'||data?.game!=='roj-sea'||data.v!==1||!allowed.has(data.state))return false;
   const w=data.serpent, finite=n=>Number.isFinite(n)&&Math.abs(n)<10e6;
   if(!w||![data.t,data.round,data.phase,data.distance,data.x,data.z,data.heading,data.vel,data.hits,data.liftY,data.sinkPitch,w.x,w.y,w.z,w.rx,w.ry,w.rz,w.jaw].every(finite))return false;
   if(!Number.isInteger(data.round)||data.round<matchGeneration||data.round===matchGeneration&&data.t<=lastMatchFrame)return false;
   if(data.t<0||data.phase<0||data.distance<0||data.vel<0||data.vel>16.01||data.hits<0||data.hits>1||w.jaw<0||w.jaw>1)return false;
   if(data.round!==matchGeneration){enter('sail');matchGeneration=data.round;}
   lastMatchFrame=data.t;matchSample=data;
   const old=state;
   ({state,phase,distance,x,z,heading,vel,hits,shown,liftY,sinkPitch,receipt}=data);helmHeel=Number.isFinite(data.helmHeel)?clamp(data.helmHeel,-.35,.35):0;rudder=Number.isFinite(data.rudder)?clamp(data.rudder,-1,1):0;
   pool=data.pool&&[data.pool.x,data.pool.z,data.pool.lift,data.pool.radius,data.pool.drain].every(finite)?{...data.pool}:null;
   cupFluid=readPeerCupFluid(pool?.fluid);if(pool?.fluid&&!cupFluid)delete pool.fluid;else if(cupFluid)pool.fluid=cupFluid;
   circling=(state==='sail'||state==='rise'&&phase<CUP_DIVE_SECONDS)&&data.serpentVisible===true;
   beat=jawCupAt(state,phase,SHIP_RISE_SECONDS,false);
   if(cupFluid&&pool)beat={...beat,water:pool.lift,lip:pool.lipY,throatEmpty:cupFluid.open,liquidRemaining:cupFluid.remaining};
   clock.t=data.t;model.root.visible=data.shipVisible===true;worm.root.visible=data.serpentVisible===true;
   worm.root.position.set(w.x,w.y,w.z);worm.root.rotation.set(w.rx,w.ry,w.rz,'YXZ');configureMouth(w.jaw,Number.isFinite(w.throatWave)?clamp(w.throatWave,0,1):0);
   if(old!==state||state==='strike')syncUi();
   return true;
  }
 });
}
