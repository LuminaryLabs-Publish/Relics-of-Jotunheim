import {T} from './three.module-C0lSiERE.js';
import {MARCH,plan,marchAt,frostGiantKit,GIANT_ANATOMY_VARIANTS} from './frost-march-kit.mjs';

const $=s=>document.querySelector(s);
const match=new URLSearchParams(location.search).get('match')==='1';let matchRole=null,moving=false;
const scene=new T.Scene, sky=0x97afbc;
scene.background=new T.Color(sky);scene.fog=new T.Fog(sky,54,265);
const camera=new T.PerspectiveCamera(57,innerWidth/innerHeight,.12,10500);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
document.body.prepend(renderer.domElement);
const sun=new T.DirectionalLight(0xffd5a8,3);sun.position.set(-350,490,230);scene.add(sun,new T.HemisphereLight(0xe7f6ff,0x4f515e,2));
const M=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness});
const wood=M(0x49382a), roof=M(0x382726),snow=M(0xc3d1d7), rock=M(0x586477),pathMat=M(0x677987),amber=new T.MeshStandardMaterial({color:0xffba6d,emissive:0xc16d27,emissiveIntensity:.69});
const cube=new T.BoxGeometry(1,1,1),cone=new T.ConeGeometry(1,1,7), pine=new T.ConeGeometry(1,1,6);
const height=(x,z)=>{
 const fade=Math.min(1,Math.abs(z)/185), edge=Math.min(1,Math.abs(x)/115);
 return Math.sin(z*.008)*8*fade+Math.sin(x*.039+z*.019)*3.7*edge+Math.sin(z*.065+x*.1)*.9*fade;
};
function setupMesh(geometry,mat,parent,x,y,z,sx,sy,sz){
 const m=new T.Mesh(geometry,mat);parent.add(m);m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;
}
const terrain=new T.PlaneGeometry(7400,10600,148,212);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,-3300);
const pos=terrain.attributes.position,colors=[];
for(let i=0;i<pos.count;i++){
 const x=pos.getX(i),z=pos.getZ(i),a=height(x,z);
 pos.setY(i,a);
 const n=.79+.13*Math.sin(x*.024+z*.015)+.058*Math.sin(z*.075-x*.013);colors.push(n*.90,n*.96,n);
}
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();
scene.add(new T.Mesh(terrain,new T.MeshStandardMaterial({color:0xb9cad1,vertexColors:true,roughness:.99})));
function trail(p1,p2,w){
 const [x,z]=p1,[a,b]=p2,len=Math.hypot(a-x,b-z),n=Math.max(2,Math.ceil(len/4)),ps=[],idx=[];
 const dx=(b-z)/len*w*.5,dz=-(a-x)/len*w*.5;
 for(let i=0;i<=n;i++)for(const s of [-1,1]){
  const f=i/n,X=x+(a-x)*f+s*dx,Z=z+(b-z)*f+s*dz;
  ps.push(X,height(X,Z)+.42,Z); // near town terrain is gently rising
 }
 for(let i=0;i<n;i++){const a=i*2;idx.push(a,a+2,a+1,a+2,a+3,a+1)}
 const g=new T.BufferGeometry;g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.computeVertexNormals();
 scene.add(new T.Mesh(g,pathMat));
}
trail([0,-64],[0,111],7);trail([0,112],[-126,182],5);
for(const [x,z,s] of [[-11,-16,1.1],[13,-5,1.3],[-17,7,1.3],[-12,31,1.2],[15,25,1.35],[18,49,.92],[754,415,1.4],[-151,185,1]]){
 const a=new T.Group;scene.add(a);a.position.set(x,height(x,z),z);a.scale.setScalar(s);
 setupMesh(cube,rock,a,0,.3,0,8.0,.66,5.8);
 setupMesh(cube,wood,a,0,2.0,0,7.8,3.8,5.1);
 for(const side of [-1,1]){
  setupMesh(cube,roof,a,0,4.4,side*1.44,8.6,.38,3.35).rotation.x=-side*.52;
  setupMesh(cube,snow,a,0,4.64,side*1.49,8.33,.11,3.18).rotation.x=-side*.52;
 }
 setupMesh(cube,roof,a,0,1.3,-2.56,1.18,2.56,.16);
 for(const u of [-2.52,2.52])setupMesh(cube,amber,a,u,2.29,-2.6,1.0,.8,.13);
 setupMesh(cube,rock,a,2.2,5.3,1.05,.85,2.6,.75);
}
const crest=new T.Group;scene.add(crest);
for(let i=0;i<16;i++){
 const x=-2100+i*290,z=1570+Math.sin(i*.7)*240,y=150+(Math.sin(i*13.1)*.5+.5)*290;
 const m=setupMesh(cone,rock,crest,x,y*.42,z,190+((i*32)%110),y,185+((i*57)%150));m.rotation.z=Math.sin(i*4)*.10;
}
const smoke=new T.Group;scene.add(smoke);
const rockBits=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),M(0xa7bcc9),160);scene.add(rockBits);rockBits.frustumCulled=false;
const fake=new T.Object3D,seed=n=>{const d=Math.sin(n*214.123+93.2)*71226.1;return d-Math.floor(d)};
const allTrees=Array.from({length:1000},(_,i)=>{
 const z=i<100?seed(i+1000)*525-75:i<450?seed(i+1000)*1450-170:seed(i+1000)*8500-7180;
 const x= i<100?(8+seed(i+2000)*100)*(seed(i+7000)>.5?1:-1):(seed(i+2000)-.5)*3200;
 return {x,z,y:height(x,z),h:3.0+seed(i+4000)*18.7,dead:false,i};
});
const treeMat=M(0x385152),trunks=new T.InstancedMesh(cube,wood,allTrees.length),crown=new T.InstancedMesh(pine,treeMat,allTrees.length*2);
for(const group of [trunks,crown]){scene.add(group);group.frustumCulled=false}
function setTree(t){
 for(const [mesh,index,p,r] of [[trunks,t.i,.26,.039],[crown,t.i*2,.61,.16],[crown,t.i*2+1,.82,.116]]){
  fake.position.set(t.x,t.y+t.h*p,t.z);fake.rotation.set(0,seed(t.i+5000)*6,0);
  if(t.dead){fake.position.y=t.y-.08;fake.rotation.z=t.i%2?Math.PI/2:-Math.PI/2;}
  fake.scale.set(t.h*r,t.h*(mesh===trunks?.56:.61),t.h*r);fake.updateMatrix();mesh.setMatrixAt(index,fake.matrix);mesh.instanceMatrix.needsUpdate=true;
 }
}
allTrees.forEach(setTree);
const presets=GIANT_ANATOMY_VARIANTS.map(v=>frostGiantKit(48+v.id,0,{variant:v.id}));
const heroPresets=new Map;
const roomSeed=/^\d{1,10}$/.test(new URLSearchParams(location.search).get("seed")||"")?Number(new URLSearchParams(location.search).get("seed"))>>>0:48;
const crowds=plan(match?roomSeed:48),runners=crowds.giants.map(spec=>{
 const variant=(spec.column+spec.row*3)%presets.length,nearHero=spec.row===0&&spec.column>=3&&spec.column<=6;
 if(nearHero&&!heroPresets.has(variant))heroPresets.set(variant,frostGiantKit(48+variant,1,{variant}));
 const gi=(nearHero?heroPresets.get(variant):presets[variant]).build(spec);
 scene.add(gi.root);gi.root.visible=false;gi.root.rotation.y=Math.PI;
 return {spec,gi,contacts:[null,null]};
});
const explorer=presets[1].build();scene.add(explorer.root);explorer.root.scale.setScalar(.0045);explorer.root.rotation.y=0;
const p={x:0,z:-31,dir:0},keys=new Set(),particles=[];
let playing=false,revealed=false,time=0,broken=0,walk=0,mode='town',safe=false,landings=0,gait=0,alive=true,last=0,settle=.3;
const rally=new T.Group;scene.add(rally);rally.position.set(-126,height(-126,182),182);
const beacon=setupMesh(cone,amber,rally,0,5.4,0,1.2,2.3,1.2);setupMesh(cube,rock,rally,0,2.4,0,1.1,4.8,1.1);
function setHud(){
 $('#coast-quest').hidden=!(safe&&alive&&!match);
 const mins=Math.floor(time/60).toString().padStart(2,'0'),sec=Math.floor(time%60).toString().padStart(2,'0');
 $('#phase').textContent=revealed?`The march · ${mins}:${sec} / 40:00`:'Hearthward';
 $('#order').textContent=!alive?'Caught by the march':mode==='complete'?'The last giant has passed':safe?'Shelter reached':revealed?'Reach the amber shelter at the bend':'Follow the road to the ridge';
 $('#info').textContent=!alive?'Press Restart to try another route.':revealed?(safe?'Watch from shelter or sail to lure the vanguard.':`${broken} trees felled · Keep clear of the footfalls.`):'WASD or arrows · Shift to sprint';
}
function pop(x,z){
 const y=height(x,z);
 for(let i=0;i<9&&particles.length<155;i++){
  particles.push({x,z,y,vx:(seed(i+landings*47)-.5)*72,vz:(seed(i+landings*57+7)-.5)*70,vy:24+seed(i+landings*59)*42,age:0,r:1+seed(i+landings*155)*2.7});
 }
}
function contact(m,s,f){
 const sole=m.gi.contactFoot();
 const x=s.x+m.gi.contactSide(f),z=s.z-(f===0?s.left.forward:s.right.forward)-sole.centre;const halfX=sole.width,halfZ=sole.length;
 for(const t of allTrees){
  if(!t.dead&&Math.abs(t.x-x)<halfX+4&&z-t.z>-(halfZ+2)&&z-t.z<halfZ+2){t.dead=true;setTree(t);broken++;}
 }
 if(Math.hypot(x-p.x,z-p.z)<540)pop(x,z);
 if(Math.abs(p.x-x)<halfX&&Math.abs(p.z-z)<halfZ&&!safe){alive=false;}
 landings++;
}
function poseExplorer(){
 const speed=moving?1:0;
 explorer.pose({left:{lift:Math.max(0,Math.sin(gait*Math.PI))*32*speed,forward:Math.cos(gait*Math.PI)*72*speed},right:{lift:Math.max(0,-Math.sin(gait*Math.PI))*32*speed,forward:-Math.cos(gait*Math.PI)*72*speed},phase:gait});
 explorer.root.position.set(p.x,height(p.x,p.z),p.z);explorer.root.rotation.y=p.dir;
}
function tick(dt,render=true){
 if(playing&&matchRole!=='guest'){
  const lr=(keys.has('a')||keys.has('arrowleft')?1:0)-(keys.has('d')||keys.has('arrowright')?1:0);
  const fb=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0);
  const drive=alive&&Math.hypot(lr,fb);moving=!!drive;
  if(drive){
   const sp=keys.has('shift')?24:11,n=sp*dt/Math.max(1,drive);
   p.x=Math.max(-2480,Math.min(2480,p.x+n*lr));p.z=Math.max(-7180,Math.min(2050,p.z+n*fb));walk+=sp*dt;
   const dir=Math.atan2(lr,fb),d=Math.atan2(Math.sin(dir-p.dir),Math.cos(dir-p.dir));p.dir+=d*Math.min(1,dt*11);
  }
  if(!revealed&&p.z>=MARCH.revealDistance){revealed=true;mode='march';settle=.9;}
  if(revealed){
   scene.fog.near=settle>0?80:520;scene.fog.far=settle>0?520:3700;settle=Math.max(0,settle-dt);
   const prev=time;time=Math.min(MARCH.duration+MARCH.duration/crowds.steps,time+dt);
   if(mode!=='complete'&&time===2400+2400/crowds.steps)mode='complete';
   for(const m of runners){
    const s=marchAt(m.spec,time,crowds),dist=Math.hypot(s.x-p.x,s.z-p.z);m.gi.root.visible=dist<3300;
    if(m.gi.root.visible){m.gi.root.position.set(s.x,height(s.x,s.z),s.z);m.gi.pose(s);}
    [s.left,s.right].forEach((o,f)=>{
     const index=o.contactIndex;
     if(o.contact&&(m.contacts[f]===null||m.contacts[f]!==index)){
      if(prev>m.spec.delay)contact(m,s,f);
      m.contacts[f]=index;
     }
    });
   }
   if(Math.hypot(p.x+126,p.z-182)<11&&alive)safe=true;
  }
  gait=drive?gait+dt*(keys.has('shift')?2.3:1.35):0;
  poseExplorer();
  beacon.rotation.y+=dt;
  for(let i=particles.length-1;i>=0;i--){
   const s=particles[i];s.age+=dt;s.x+=s.vx*dt;s.z+=s.vz*dt;s.y+=s.vy*dt;s.vy-=36*dt;
   if(s.age>3.1||s.y<height(s.x,s.z))particles.splice(i,1);
  }
  for(let i=0;i<particles.length;i++){
   const s=particles[i];fake.position.set(s.x,s.y,s.z);fake.rotation.set(s.age,i,s.age);fake.scale.setScalar(s.r);fake.updateMatrix();rockBits.setMatrixAt(i,fake.matrix);
  }
  rockBits.count=particles.length;rockBits.instanceMatrix.needsUpdate=true;
 }
 const dy=height(p.x,p.z);
 camera.position.set(p.x+2.9,dy+(revealed?5.7:3.8),p.z-(revealed?11.7:8.4));
 camera.lookAt(p.x-(revealed?12:0),dy+(revealed?21:1.9),p.z+(revealed?31:14));
 setHud();if(render)renderer.render(scene,camera);
}
function reset(){
 p.x=0;p.z=-31;p.dir=0;moving=false;revealed=false;time=0;broken=0;walk=0;mode='town';safe=false;landings=0;gait=0;alive=true;settle=.3;particles.length=0;scene.fog.near=54;scene.fog.far=265;
 for(const a of runners){a.gi.root.visible=false;a.contacts=[null,null];}
 for(const t of allTrees)if(t.dead){t.dead=false;setTree(t);}
 playing=true;$('#card').hidden=true;$('#hud').hidden=false;$('#actions').hidden=false;
}
$('#start').onclick=()=>{if(!match)reset()};$('#reset').onclick=()=>{if(!match)reset()};
if(match){$('#card').hidden=true;$('#actions').style.display='none'}
window.addEventListener('keydown',e=>{if(match)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','shift'].includes(k)){e.preventDefault();keys.add(k);}});
window.addEventListener('keyup',e=>{if(!match)keys.delete(e.key.toLowerCase())});window.addEventListener('blur',()=>keys.clear());
for(const b of document.querySelectorAll('#touch button')){
 b.onpointerdown=e=>{if(match)return;b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};
 b.onpointerup=b.onpointercancel=()=>keys.delete(b.dataset.key);
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
if(match){
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 window.rojMatch={
  start(role){if(role!=='host'&&role!=='guest')return false;matchRole=role;keys.clear();reset();poseExplorer();return true},
  setInput(input){
   if(matchRole!=='host'||!input||typeof input!=='object')return false;
   keys.clear();
   for(const [field,key] of Object.entries({forward:'w',back:'s',left:'a',right:'d',sprint:'shift'}))if(input[field]===true)keys.add(key);
   return true;
  },
  read(){return {x:p.x,z:p.z,dir:p.dir,time,walk,gait,moving,revealed,mode,safe,alive,landings,brokenIds:allTrees.filter(x=>x.dead).map(x=>x.i)}},
  apply(s){
   if(matchRole!=='guest'||!s||typeof s!=='object')return false;
   if(![s.x,s.z,s.dir,s.time,s.walk,s.gait,s.landings].every(Number.isFinite)||!['town','march','complete'].includes(s.mode)||!Array.isArray(s.brokenIds)||s.brokenIds.length>allTrees.length)return false;
   p.x=clamp(s.x,-2480,2480);p.z=clamp(s.z,-7180,2050);p.dir=s.dir%(Math.PI*2);time=clamp(s.time,0,MARCH.duration+crowds.period);walk=clamp(s.walk,0,1e8);gait=clamp(s.gait,0,1e8);moving=s.moving===true;revealed=s.revealed===true;mode=s.mode;safe=s.safe===true;alive=s.alive===true;landings=Math.floor(clamp(s.landings,0,1e5));
   scene.fog.near=revealed?520:54;scene.fog.far=revealed?3700:265;
   const prevBroken=broken,id=new Set(s.brokenIds.filter(i=>Number.isInteger(i)&&i>=0&&i<allTrees.length));broken=id.size;
   for(const t of allTrees){const dead=id.has(t.i);if(dead!==t.dead){t.dead=dead;setTree(t)}}
   if(safe&&prevBroken!==broken)beacon.rotation.y=(time*.4)%(Math.PI*2);
   for(const m of runners){
    if(!revealed){m.gi.root.visible=false;continue}
    const a=marchAt(m.spec,time,crowds);m.gi.root.visible=Math.hypot(a.x-p.x,a.z-p.z)<3300;
    if(m.gi.root.visible){m.gi.root.position.set(a.x,height(a.x,a.z),a.z);m.gi.pose(a)}
   }
   poseExplorer();return true;
  }
 };
 window.dispatchEvent(new Event('roj-match-ready'));
}
const review=new URLSearchParams(location.search).get('review')==='1';
if(review)window.rojFrostMarchReview={
 state:()=>({playing,revealed,time,mode,safe,broken,landings,walk,x:p.x,z:p.z,alive,giants:runners.length,variants:[...new Set(runners.map(x=>x.gi.measure().variant))],visible:runners.filter(m=>m.gi.root.visible).length,rows:MARCH.rows,tall:MARCH.height,steps:crowds.steps,step:crowds.step,duration:MARCH.duration,gl:renderer.getContext().getError()}),
 advance:(seconds)=>{for(let i=0;i<Math.ceil(seconds*30);i++)tick(1/30,false);tick(0,true)}
};
renderer.setAnimationLoop(t=>{const dt=last?Math.min(.05,Math.max(0,(t-last)*.001)):0;last=t;tick(dt)});
