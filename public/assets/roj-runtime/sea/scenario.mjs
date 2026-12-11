import {THREE as T,makeSerpentKit,makeLongshipKit,tide} from './factory.mjs';
import {makeWaveKit,bowlHeightAt} from './wave-kit.mjs';
import {stepHelm} from './helm-r50.mjs';
import {COAST_SCALE,SHIP_SCALE,SHIP_RISE_SECONDS,shipPoolAt} from './ship-encounter.mjs';
import {makeSerpentAxial} from './axial-r49.mjs';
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
void main(){vec3 q=normalize(n);float h=clamp(q.y*2.4,0.,1.);
vec3 c=mix(vec3(.31,.45,.45),vec3(.034,.089,.15),sqrt(h));float facing=max(0.,dot(sun,q));
float strata=.5+.5*sin(q.x*9.+q.z*8.+q.y*25.+sin(q.z*7.));float wisps=.45+.55*sin(q.x*17.-q.z*11.+q.y*63.);
c+=facing*facing*vec3(.25,.19,.115)*(1.-h)+pow(facing,102.)*vec3(.96,.60,.29)+pow(max(0.,strata*wisps),2.5)*.065*(1.-h);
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
const worm=makeSerpentKit(roomSeed===undefined?511:(roomSeed^511)>>>0,{standaloneAxial:false});
const axial=makeSerpentAxial(T,{seed:roomSeed??511});worm.root.add(axial.mesh);worm.root.scale.setScalar(SHIP_SCALE);scene.add(worm.root);
let ingress=createIngress({scale:SHIP_SCALE});const localPoint=new T.Vector3();
const shipBox=new T.Box3().setFromObject(model.root,true);
const points=hullSections({minX:shipBox.min.x,maxX:shipBox.max.x,minY:shipBox.min.y,maxY:shipBox.max.y,minZ:shipBox.min.z,maxZ:shipBox.max.z});
let pool=null,liftY=0,liftV=0,sinkPitch=0,mouthGape=0,throatWave=0,committedAt=null,receipt=null,attempts=0;
let quest=false,giant=null,lead=null,bait=0,lastAxial=-1,rudder=0,helmHeel=0;
const creatureScale=()=>quest?COAST_SCALE:SHIP_SCALE;
const waterLift=(x,z,p)=>p?.mode==='bowl'?bowlHeightAt(x,z,p):surfaceOffset(x,z,p);
const qCenter={x:-65,z:330};
function giantShape(){
 if(giant)return giant;
 giant=frostGiantKit(50,1,{variant:2}).build();
 const still={forward:0,lift:0,contact:true};giant.pose({left:still,right:still,phase:0});
 scene.add(giant.root);
 return giant;
}
function beginQuest(){
 if(matchMode)return;quest=true;enter('sail');
 const g=giantShape();g.root.visible=true;lead={x:-176,z:334,step:0,caught:false};
 setLog('Coastal quest · Sail out to the pale offshore marker and draw the lead Frost Giant in.');
}
const marker=new T.Mesh(new T.RingGeometry(15,17,48),new T.MeshBasicMaterial({color:0xa9e1d0,transparent:true,opacity:.75,side:T.DoubleSide}));
marker.rotation.x=-Math.PI/2;marker.position.set(qCenter.x,1.9,qCenter.z-150);marker.visible=false;scene.add(marker);
function paceGiant(dt,advance=true){
 if(!quest||!lead||!giant)return;
 const towards=Math.atan2(qCenter.x-lead.x,qCenter.z-lead.z);
 if(advance&&bait>0&&state==='sail'){
  const dist=Math.hypot(qCenter.x-lead.x,qCenter.z-lead.z),m=Math.min(dist,3.34*dt);
  lead.x+=Math.sin(towards)*m;lead.z+=Math.cos(towards)*m;lead.step+=m/210.5;
 }
 const walking=state==='sail'&&bait>0;
 const f=(p)=>({forward:walking?Math.cos(p*Math.PI)*22:0,lift:walking?Math.max(0,Math.sin(p*Math.PI))*12:0,contact:!walking||Math.sin(p*Math.PI)<=0});
 giant.pose({left:f(lead.step),right:f(lead.step+1),phase:lead.step});
 giant.root.rotation.y=towards;
 giant.root.position.set(lead.x,3+liftY,lead.z);
 giant.root.visible=!lead.caught;
}
const mouthWidthWorld=()=>worm.aperture().halfWidth*2*creatureScale();
function configureMouth(g,wave=0){mouthGape=g;throatWave=wave;worm.pose(g,wave);}
function attackPose(t){
 if(!pool)return;
 const size=creatureScale(),w=quest?poolAt(state,phase):shipPoolAt(state,phase);
 const anchorX=pool.anchorX??pool.x,anchorZ=pool.anchorZ??pool.z,yaw=Math.PI+.16;
 worm.root.position.set(anchorX,w.lipY-FIT_GAPE.z*size,anchorZ);
 worm.root.rotation.set(-Math.PI/2,yaw,0,'YXZ');
 if(quest){pool={...pool,...w};}
 else{
  worm.root.updateMatrixWorld(true);
  const c=worm.root.localToWorld(localPoint.set(0,FIT_GAPE.centerY,FIT_GAPE.z));
  pool={...w,x:c.x,z:c.z,anchorX,anchorZ,heading:yaw};
 }
 worm.root.visible=state==='strike'&&w.visible>.01;
}
function measureIngress(t){
 model.root.updateMatrixWorld(true);worm.root.updateMatrixWorld(true);
 let hull;
 if(quest&&giant){
  giant.root.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(giant.root);
  hull=Object.fromEntries(['bow','midship','stern'].map((id,i)=>{
   const y=[box.min.y,(box.min.y+box.max.y)*.5,box.max.y][i];
   return [id,[[box.min.x,y,box.min.z],[box.max.x,y,box.min.z],[box.min.x,y,box.max.z],[box.max.x,y,box.max.z],[(box.min.x+box.max.x)/2,y,(box.min.z+box.max.z)/2]].map(v=>worm.root.worldToLocal(localPoint.fromArray(v)).toArray())];
  }));
 }else hull=Object.fromEntries(Object.entries(points).map(([id,vs])=>[id,vs.map(v=>worm.root.worldToLocal(localPoint.fromArray(v).applyMatrix4(model.root.matrixWorld)).toArray())]));
 return ingress.step(sweepFrame(hull,worm.aperture(),t));
}
const launch=document.querySelector('#launch'),start=document.querySelector('#title'),ending=document.querySelector('#end'),helm=document.querySelector('#helm'),log=document.querySelector('#log');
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
 state=p;water.clear();model.root.visible=true;worm.root.visible=false;configureMouth(0);worm.root.scale.setScalar(creatureScale());ingress=createIngress({scale:creatureScale()});lastAxial=-1;rudder=helmHeel=0;pool=null;liftY=liftV=sinkPitch=0;committedAt=receipt=null;attempts=0;bait=0;lead=null;marker.visible=false;if(giant)giant.root.visible=false;distance=heading=vel=x=z=phase=hits=0;shown=false;input.clear();
 start.hidden=matchMode||p!=='menu';ending.hidden=true;helm.hidden=matchMode||p==='menu';log.hidden=p==='menu';
 camera.position.set(-17,11,-29);target.set(0,5,20);camera.lookAt(target);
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
function applyShipPose(t){
 const roll=pool&&!quest?pool.drain:0,dx=Math.sin(heading),dz=Math.cos(heading);
 const center=tide(x,z,t),front=tide(x+dx*7.25,z+dz*7.25,t),astern=tide(x-dx*7.25,z-dz*7.25,t);
 const starboard=tide(x+dz*2.8,z-dx*2.8,t),port=tide(x-dz*2.8,z+dx*2.8,t);
 const support=state==='rise'&&!quest?pool:null;
 const crest=support?waterLift(x+dx*7.25,z+dz*7.25,support)-waterLift(x-dx*7.25,z-dz*7.25,support):0;
 const bank=support?waterLift(x+dz*2.8,z-dx*2.8,support)-waterLift(x-dz*2.8,z+dx*2.8,support):0;
 const trim=clamp(Math.atan2(astern-front-crest,14.5),-.28,.28),heel=clamp(Math.atan2(starboard-port+bank,5.6)+helmHeel,-.30,.30);
 model.root.position.set(x,center*.6+(front+astern)*.2+.46+(quest?0:liftY),z);
 model.root.rotation.set(trim*(1-roll)+.012*Math.sin(t*1.08)+(quest?0:sinkPitch),heading,heel*(1-roll)+.016*Math.sin(t*.83)-.18*roll,'YXZ');
}
function simulate(dt){
 clock.t+=dt;const t=clock.t;
 if(state==='sail'||state==='rise'){
  const has=k=>matchMode?Boolean(netControls[k]):input.has(k);
  const next=stepHelm({x,z,heading,vel,rudder,heel:helmHeel},{thrust:has('thrust'),left:has('left'),right:has('right')},dt,{disturbance:state==='rise'?.42:0});
  ({x,z,heading,vel,rudder}=next);helmHeel=next.heel;distance+=next.travel;
  if(quest&&lead&&state==='sail'){
   marker.visible=bait===0;
   if(!bait&&offshore({x,z})&&Math.hypot(x-marker.position.x,z-marker.position.z)<49){
    bait=1;marker.visible=false;setLog('The lead giant saw you. Hold offshore while it crosses.');
   }
   paceGiant(dt);
  }
  const readyQuest=quest&&bait>0&&lead&&Math.hypot(lead.x-qCenter.x,lead.z-qCenter.z)<11;
  if(state==='sail'&&(readyQuest||!quest&&offshore({x,z}))){
   state='rise';phase=0;pool=quest?{...qCenter}:{x:x+Math.sin(heading)*29,z:z+Math.cos(heading)*29};mark={x,z};
   shown=true;attempts++;setLog(quest?'The pool is rising under the lead giant. Stay clear.':'The sea is lifting. Keep hold of the helm.');
  }
  if(state==='rise'){
   phase+=dt;attackPose(t);liftY=waterLift(quest?lead.x:x,quest?lead.z:z,pool);paceGiant(dt,false);
   if(phase>=(quest?RISE_TIME:SHIP_RISE_SECONDS)){state='strike';phase=0;helm.hidden=true;input.clear();liftV=0;ingress.reset();setLog('The water is draining. Something is underneath.');}
  }
 }
 if(state==='strike'){
  phase+=dt;attackPose(t);
  const oldX=x,oldZ=z,attraction=Math.min(.19,.035+.14*pool.drain);
  if(!quest){x+=(pool.x-x)*Math.min(1,attraction*dt);z+=(pool.z-z)*Math.min(1,attraction*dt);}
  vel=Math.min(16,Math.hypot(x-oldX,z-oldZ)/Math.max(dt,.001));
  const f=fallStep({y:liftY,dy:liftV},waterLift(quest?lead.x:x,quest?lead.z:z,pool),dt,sinkPitch,pool.drain);
  if(quest&&committedAt!==null)liftV=Math.max(-44,f.dy);else liftV=f.dy;liftY=f.y;sinkPitch=.62*smooth((pool.drain-.15)/.48);
  const closing=committedAt===null?0:smooth((t-committedAt-.75)/2.55);
  configureMouth(Math.max(.01,Math.min(1,smooth((phase-.25)/1.62)-closing*.98)),committedAt===null?0:clamp((t-committedAt-.31)/2.35,0,1));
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
  if(!hits&&committedAt===null&&phase>(quest?20:10)){x=mark.x;z=BOUNDARY-35;state='sail';phase=0;liftY=liftV=sinkPitch=0;pool=null;worm.root.visible=false;helm.hidden=matchMode;setLog('The opening missed. Steer out again.');}
 }else if(state==='end'){
  phase+=dt;worm.root.position.y-=dt*11;configureMouth(.018);if(phase>4)worm.root.visible=false;
 }
}
function render(dt){
 const t=clock.t;
 const strike=state==='strike',rising=state==='rise',d=pool?.drain??0,dx=Math.sin(heading),dz=Math.cos(heading);
 applyShipPose(t);
 model.sail.scale.set(1,1,1+.08*Math.sin(t*2.3));
 const heightCue=smooth(Math.max(0,pool?.lift??liftY)/(quest?86:49));
 const back=quest?520:strike?148:rising?33+86*heightCue:33,side=quest?178:strike?67:rising?16+38*heightCue:16;
 const damp=1-Math.exp(-dt*(state==='menu'?2.0:3.2));
 const vantage=quest?268:strike?108+42*(1-d):rising?24+liftY+58*heightCue:13;
 camera.position.lerp(v.set(x-dx*back-dz*side,vantage,z-dz*back+dx*side),damp);
 target.lerp(v.set(quest&&lead?lead.x:strike&&pool?pool.x:x+dx*8,quest&&lead?Math.max(-18,225+liftY):strike?(hits?-9:Math.min(68,Math.max(9,model.root.position.y*.67))):3+Math.max(0,liftY),quest&&lead?lead.z:strike&&pool?pool.z:z+dz*20),damp);camera.lookAt(target);
 sky.position.copy(camera.position);water.mesh.position.set(Math.round(x/50)*50,0,Math.round(z/50)*50);
 if(worm.root.visible&&(t-lastAxial>.065||t<lastAxial)){axial.pose({time:t,drive:.53,bend:.22,lod:'far'});lastAxial=t;}
 let intake=null;
 if(worm.root.visible&&pool&&strike){
  const a=worm.aperture();worm.root.updateMatrixWorld(true);
  const center=worm.root.localToWorld(localPoint.set(a.x??0,a.centerY,a.z));
  intake={x:center.x,z:center.z,halfX:a.halfWidth*creatureScale(),halfZ:(a.yMax-a.yMin)*creatureScale()*.5,heading:worm.root.rotation.y,drain:d};
 }
 water.tick(t,{x,z,heading,speed:vel,active:model.root.visible&&['sail','rise'].includes(state),pool:state==='end'?null:pool,intake});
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
if(new URL(location.href).searchParams.has('review'))window.rojSerpentRead=()=>({state,phase,distance,x,z,heading,vel,seen:shown,visible:worm.root.visible,shipVisible:model.root.visible,mouthWidth:mouthWidthWorld(),serpentScale:creatureScale(),helmHeel,rudder,opening:worm.aperture(),intent:state,creatureFacingUp:Math.abs(worm.root.rotation.x+Math.PI/2)<.01,pool,liftY,quest,lead,bait,ingress:receipt,attempts,swallows:hits,wake:water.wake(),drawing:[renderer.domElement.width,renderer.domElement.height]});

if(matchMode){
 document.querySelector('#vanguard').style.display='none';
 log.hidden=false;setLog('Waiting for the crew…');
 const restart=document.querySelector('#restart');
 const syncUi=()=>{
  start.hidden=true;helm.hidden=true;ending.hidden=state!=='end';log.hidden=state==='end';
  restart.hidden=matchRole!=='host';
  if(state==='sail')setLog('Crew aboard · W / ↑ sail · A / D steer');
  else if(state==='rise')setLog('The sea is lifting. Keep hold of the helm.');
  else if(state==='strike')setLog(hits?'The sea closes.':'The water is draining. Something is underneath.');
 };
 const allowed=new Set(['sail','rise','strike','end']);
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
   clock.t=data.t;model.root.visible=data.shipVisible===true;worm.root.visible=data.serpentVisible===true;
   worm.root.position.set(w.x,w.y,w.z);worm.root.rotation.set(w.rx,w.ry,w.rz,'YXZ');configureMouth(w.jaw,Number.isFinite(w.throatWave)?clamp(w.throatWave,0,1):0);
   if(old!==state||state==='strike')syncUi();
   return true;
  }
 });
}
