import {THREE as T,makeSerpentKit,makeLongshipKit,tide} from './factory.mjs';
import {makeWaveKit} from './wave-kit.mjs';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.35,1700);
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
const worm=makeSerpentKit(roomSeed===undefined?undefined:(roomSeed^511)>>>0);scene.add(worm.root);
const g=new T.IcosahedronGeometry(1,0),sp=new T.MeshBasicMaterial({color:0xa2c7be,transparent:true,opacity:.62}),foam=new T.InstancedMesh(g,sp,192),o=new T.Object3D();
foam.frustumCulled=false;foam.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(foam);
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
 state=p;water.clear();model.root.visible=true;worm.root.visible=false;worm.pose(0);distance=heading=vel=x=z=phase=hits=0;shown=false;input.clear();
 start.hidden=matchMode||p!=='menu';ending.hidden=true;helm.hidden=matchMode||p==='menu';log.hidden=p==='menu';
 camera.position.set(-17,11,-29);target.set(0,5,20);camera.lookAt(target);
 setLog('Sail into the open sea · W / ↑ · Steer with A / D');
}
launch.addEventListener('click',()=>enter('sail'));document.querySelector('#restart').addEventListener('click',()=>{if(!matchMode){enter('sail');return;}if(matchRole==='host'){matchGeneration++;enter('sail');}});
function resize(){
 const exact=new URL(location.href).searchParams.has('capture');
 renderer.setPixelRatio(exact?1:Math.min(devicePixelRatio||1,1.35));renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();enter('menu');
function updateFoam(t,surge,roll){
 const visible=state==='strike';
 foam.visible=visible;if(!visible)return;
 const dx=Math.sin(heading),dz=Math.cos(heading),impact=state==='strike';
 for(let i=0;i<192;i++){
  const k=(i*1597%2003)/2003,j=(i*877%1747)/1747,side=i%2?-1:1;
  let xx,zz,sz;
  if(impact&&i>40){
   let a=k*6.283+t*.075,r=(6+55*j)*(.2+.85*roll);
   xx=x+Math.cos(a)*r;zz=z+Math.sin(a)*r;sz=(.6+1.8*j)*(1-roll*.65);
  }else{
   let back=8+j*(16+Math.max(0,surge)*2.4),wing=side*(2.4+j*back*.27+k*4);
   xx=x-dx*back+dz*wing;zz=z-dz*back-dx*wing;sz=(.11+k*.53)*(surge/16);
  }
  o.position.set(xx,tide(xx,zz,t)+.14,zz);o.scale.set(sz,Math.max(.025,sz*.14),sz*2.8);o.rotation.y=heading+side*.3;o.updateMatrix();foam.setMatrixAt(i,o.matrix);
 }
 foam.instanceMatrix.needsUpdate=true;
}
function simulate(dt){
 clock.t+=dt;const t=clock.t;
 if(state==='sail'||state==='rise'){
  const has=k=>matchMode?Boolean(netControls[k]):input.has(k);
  const steer=Number(has('left'))-Number(has('right'));
  heading=clamp(heading+steer*dt*.66,-1.02,1.02);if(!steer)heading*=Math.exp(-dt*.045);
  vel+=(Number(has('thrust'))*16-vel)*(1-Math.exp(-dt*.64));
  x+=Math.sin(heading)*vel*dt;z+=Math.cos(heading)*vel*dt;distance+=vel*dt;
  if(state==='sail'&&z>=154){state='rise';phase=0;mark={x,z};shown=true;worm.root.visible=true;setLog('Something is rising ahead. Keep hold of the helm.');}
  if(state==='rise'){
   phase+=dt;const r=ease(phase/6.8);
   worm.root.position.set(mark.x+(x-mark.x)*.46+25*(1-r),-81+132*r,mark.z+202-33*r);
   worm.root.rotation.set(-.19*(1-r),Math.PI+.12*(1-r),.09*Math.sin(t*.5));worm.pose(ease((phase-2.1)/3.8)*.72);
   if(phase>=7.25){state='strike';phase=0;helm.hidden=true;input.clear();mark={x,z};setLog('The World Serpent');}
  }
 }
 if(state==='strike'){
  phase+=dt;const l=ease(phase/4.45),mouthClose=ease((phase-3.78)/1.17);
  const faceDistance=177-147*l;
  worm.root.position.lerp(v.set(mark.x,53-51*l,mark.z+faceDistance),1-Math.exp(-dt*3.9));
  worm.root.rotation.set(-.065+ .68*mouthClose,Math.PI,.025);
  worm.pose(.73+.27*ease(phase/2)-.98*mouthClose);
  if(phase>=4.48&&!hits){hits++; model.root.visible=false;setLog('The sea closes.');}
  if(phase>=6.35){state='end';phase=0;ending.hidden=false;log.hidden=true;document.querySelector('#restart').focus();}
 }else if(state==='end'){
  phase+=dt;worm.root.position.y-=dt*9*(1-ease(phase/4));worm.pose(.018);if(phase>4)worm.root.visible=false;
 }
}
function render(dt){
 const t=clock.t;
 let strike=state==='strike',roll=strike?ease((phase-.5)/4.2):0,dx=Math.sin(heading),dz=Math.cos(heading);
 const center=tide(x,z,t),front=tide(x+dx*7.25,z+dz*7.25,t),astern=tide(x-dx*7.25,z-dz*7.25,t);
 const starboard=tide(x+dz*2.8,z-dx*2.8,t),port=tide(x-dz*2.8,z+dx*2.8,t);
 const trim=clamp(Math.atan2(astern-front,14.5),-.16,.16),heel=clamp(Math.atan2(starboard-port,5.6),-.16,.16);
 model.root.position.set(x,center*.6+(front+astern)*.2+.46-roll*.82,z);
 model.root.rotation.set(trim+.012*Math.sin(t*1.08)+.25*roll,heading,heel+.016*Math.sin(t*.83)-.48*roll,'YXZ');
 model.sail.scale.set(1,1,1+.08*Math.sin(t*2.3));
 const orbit=state==='menu'?.33:state==='rise'?.36*ease(phase/3):strike?.60*ease(phase/2):.1;
 const back=strike?45:33,side=15+orbit*24;
 const damp=1-Math.exp(-dt*(state==='menu'?2.0:3.2));
 camera.position.lerp(v.set(x-dx*back-dz*side,12+orbit*11+roll*2,z-dz*back+dx*side),damp);
 const glance=state==='rise'?Math.max(0,worm.root.position.y)*.43: strike?Math.max(2,worm.root.position.y*.51):3;
 target.lerp(v.set(x+dx*8,5+glance,z+dz*(state==='rise'||strike?55:19)),damp);camera.lookAt(target);
 sky.position.copy(camera.position);water.mesh.position.set(Math.round(x/50)*50,0,Math.round(z/50)*50);
 water.tick(t,{x,z,heading,speed:vel,active:model.root.visible&&['sail','rise'].includes(state)});updateFoam(t,vel,roll);renderer.render(scene,camera);
}
function loop(ms){
 const dt=Math.max(.001,Math.min(.12,(ms-lastReal)/1000));lastReal=ms;
 if(!matchMode||matchRole==='host')simulate(dt);
 else if(!matchRole)clock.t+=dt;
 render(dt);requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
if(new URL(location.href).searchParams.has('review'))window.rojSerpentRead=()=>({state,phase,distance,x,z,heading,vel,seen:shown,visible:worm.root.visible,shipVisible:model.root.visible,mouthWidth:worm.mouthWidth,swallows:hits,wake:water.wake(),drawing:[renderer.domElement.width,renderer.domElement.height]});

if(matchMode){
 log.hidden=false;setLog('Waiting for the crew…');
 const restart=document.querySelector('#restart');
 const syncUi=()=>{
  start.hidden=true;helm.hidden=true;ending.hidden=state!=='end';log.hidden=state==='end';
  restart.hidden=matchRole!=='host';
  if(state==='sail')setLog('Crew aboard · W / ↑ sail · A / D steer');
  else if(state==='rise')setLog('Something is rising ahead. Keep hold of the helm.');
  else if(state==='strike')setLog(hits?'The sea closes.':'The World Serpent');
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
    shipVisible:model.root.visible,serpentVisible:worm.root.visible,
    serpent:{x:worm.root.position.x,y:worm.root.position.y,z:worm.root.position.z,rx:worm.root.rotation.x,ry:worm.root.rotation.y,rz:worm.root.rotation.z,jaw:worm.mandible.rotation.x/1.08}};
  },
  apply(data){
   if(matchRole!=='guest'||data?.game!=='roj-sea'||data.v!==1||!allowed.has(data.state))return false;
   const w=data.serpent, finite=n=>Number.isFinite(n)&&Math.abs(n)<10e6;
   if(!w||![data.t,data.round,data.phase,data.distance,data.x,data.z,data.heading,data.vel,data.hits,w.x,w.y,w.z,w.rx,w.ry,w.rz,w.jaw].every(finite))return false;
   if(!Number.isInteger(data.round)||data.round<matchGeneration||data.round===matchGeneration&&data.t<=lastMatchFrame)return false;
   if(data.t<0||data.phase<0||data.distance<0||data.vel<0||data.vel>16.01||data.hits<0||data.hits>1||w.jaw<0||w.jaw>1)return false;
   if(data.round!==matchGeneration){enter('sail');matchGeneration=data.round;}
   lastMatchFrame=data.t;matchSample=data;
   const old=state;
   ({state,phase,distance,x,z,heading,vel,hits,shown}=data);
   clock.t=data.t;model.root.visible=data.shipVisible===true;worm.root.visible=data.serpentVisible===true;
   worm.root.position.set(w.x,w.y,w.z);worm.root.rotation.set(w.rx,w.ry,w.rz);worm.pose(w.jaw);
   if(old!==state||state==='strike')syncUi();
   return true;
  }
 });
}
