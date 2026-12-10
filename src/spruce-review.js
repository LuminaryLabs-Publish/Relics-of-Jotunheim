import * as T from 'three';
import {makeSpruce,spruceMaterial,windStep,stages} from './spruce-kit.js';
import {spruceControls,spruceSettings,r7SpruceSeeds} from './kit-noise.js';
const q=new URLSearchParams(location.search),stage=Math.max(1,Math.min(11,Math.trunc(Number(q.get('pass')||11))||11));
const lod=q.get('lod')==='1'?1:0;
let seed=Number(q.get('seed')||3083)>>>0,settings=spruceSettings(Object.fromEntries(q)), angle=+q.get('angle')||0;
let tree=makeSpruce(seed,{stage,lod,controls:settings});
const set=document.querySelector('#pass');stages.forEach((title,i)=>set.add(new Option(String(i+1),String(i+1),i+1===stage,i+1===stage)));
set.onchange=()=>{const u=new URL(location.href);u.searchParams.set('pass',set.value);location.assign(u);};
const mount=document.querySelector('#mount'),scene=new T.Scene();scene.background=new T.Color('#b5c7cb');scene.fog=new T.Fog('#b5c7cb',16,31);
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
mount.append(renderer.domElement);
const camera=new T.PerspectiveCamera(37,1,.1,80);
const view=(c,index,detail=false)=>{
 const v=[[4.8,3.1,6.1],[7.3,2.9,-2.6],[-4.8,3.1,-6.1],[4.1,.61,6.8],[3.7,7.25,4.6]][index]??[4.8,3.1,6.1];
 if(q.get('join')==='1'){const a=index*Math.PI*.44+.3;c.position.set(1.15*Math.cos(a),1.27,1.15*Math.sin(a));c.lookAt(0,.85,0);}
 else if(detail){c.position.set(1.9,1.84,2.22);c.lookAt(.26,1.37,0);}
 else{c.position.set(...v);c.lookAt(0,1.7,0);}
};
view(camera,angle,q.get('detail')==='1');
const ambient=new T.HemisphereLight('#c7e5ff','#636356',1.95);scene.add(ambient);
const sun=new T.DirectionalLight('#ffd6ac',3.25);sun.position.set(4,8,3);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-4,right:4,top:5,bottom:-4,near:.1,far:18});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018;
scene.add(sun);
const floor=new T.Mesh(new T.PlaneGeometry(26,26),new T.MeshStandardMaterial({color:'#868f83',roughness:.96}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.045;floor.receiveShadow=true;scene.add(floor);
const uniforms={air:{value:0},time:{value:0}};
const models=new T.Group();scene.add(models);
let materials,grid=false;
function show(next,refreshMaterials=true){
 for(const mesh of Array.from(models.children)){mesh.geometry.dispose();models.remove(mesh);}
 if(refreshMaterials){if(materials)Object.values(materials).forEach(m=>m.dispose());materials={};}
 for(const [name,geometry] of Object.entries(next.parts)){
  if(!geometry||(q.get('wood')==='1'&&name!=='bark'&&!grid))continue;
  const m=new T.Mesh(geometry,materials[name]??=(q.get('clay')==='1'&&name==='bark'?new T.MeshStandardMaterial({color:'#bbb5a7',roughness:.86}):spruceMaterial(name,next,uniforms)));
  m.castShadow=name!=='snow';m.receiveShadow=q.get('join')!=='1';models.add(m);
 }
}
show(tree);
document.querySelector('#intent').textContent=stages[stage-1];
const stat=()=>{document.querySelector('#stats').textContent='Seed '+seed+' · LOD '+lod+' · '+Object.values(tree.stats.triangles).reduce((a,b)=>a+b,0).toLocaleString()+' triangles';};
stat();
const seedInput=document.querySelector('#seed'),angles=document.querySelector('#angle'),fields={};
seedInput.value=seed;angles.value=angle;
function sync(){
 const u=new URL(location.href);u.searchParams.delete('grid');u.searchParams.set('seed',seed);
 for(const [k,v] of Object.entries(settings))u.searchParams.set(k,v);
 history.replaceState(null,'',u);
}
function rebuild(){tree=makeSpruce(seed,{stage,lod,controls:settings});show(tree);stat();sync();}
let inputFrame;
for(const [k,[min,max,,step]] of Object.entries(spruceControls)){
 const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
 label.append(({octaves:'Octaves',shape:'Shape',roughness:'Surface variation',snow:'Snow'})[k]+' ',input,out);
 Object.assign(input,{type:'range',id:k,min,max,step,value:settings[k]});out.textContent=settings[k];fields[k]={input,out};
 input.oninput=()=>{settings=spruceSettings({...settings,[k]:input.value});out.textContent=settings[k];cancelAnimationFrame(inputFrame);inputFrame=requestAnimationFrame(rebuild);};
 document.querySelector('#sliders').append(label);
}
function select(entry){seed=entry.seed;settings={...entry.controls};seedInput.value=seed;
 for(const [k,{input,out}] of Object.entries(fields)){input.value=settings[k];out.textContent=settings[k];}
 rebuild();
}
seedInput.onchange=()=>select({seed:Number(seedInput.value)>>>0,controls:settings});
angles.onchange=()=>{angle=+angles.value;view(camera,angle);const u=new URL(location.href);u.searchParams.set('angle',angle);u.searchParams.delete('detail');history.replaceState(null,'',u);};
document.querySelector('#randomize').onclick=()=>{const [s]=crypto.getRandomValues(new Uint32Array(1));select({seed:s,controls:spruceSettings({octaves:1+Math.floor(Math.random()*6),shape:Math.random(),roughness:Math.random(),snow:Math.random()})});};
const sheet=document.querySelector('#sheet'),panel=document.querySelector('#seedGrid'),gridButton=document.querySelector('#gridButton'),gridStatus=document.querySelector('#gridStatus');
const roster=r7SpruceSeeds();let complete=false,generation=0;
async function renderGrid(){
 const token=++generation;grid=true;panel.hidden=false;mount.hidden=true;gridButton.textContent='Back to single view';
 if(complete)return;
 const ctx=sheet.getContext('2d'),size=128;ctx.fillStyle='#17262c';ctx.fillRect(0,0,1280,1280);
 const gc=camera.clone();gc.aspect=1;gc.updateProjectionMatrix();view(gc,0);
 renderer.shadowMap.enabled=false;renderer.setPixelRatio(1);renderer.setSize(size,size,false);uniforms.air.value=0;uniforms.time.value=0;
 for(const [i,row] of roster.entries()){
  if(!grid||token!==generation)return;
  const asset=makeSpruce(row.seed,{stage:11,lod:0,controls:row.controls});
  show(asset,i===0);renderer.render(scene,gc);
  const x=i%10*size,y=Math.floor(i/10)*size;
  ctx.drawImage(renderer.domElement,x+1,y+1,size-2,size-2);
  ctx.fillStyle='#152329';ctx.fillRect(x+1,y+106,size-2,21);
  ctx.fillStyle='white';ctx.font='11px system-ui';ctx.fillText(String(i+1).padStart(3,'0')+' · '+row.seed,x+5,y+121);
  gridStatus.textContent='Rendered '+(i+1)+' / 100. Click any tile to inspect its seed and sliders.';
  if(i%4===3)await new Promise(requestAnimationFrame);
 }
 complete=true;document.body.dataset.gridReady='100';
}
function leaveGrid(){generation++;grid=false;panel.hidden=true;mount.hidden=false;gridButton.textContent='100-seed grid';renderer.shadowMap.enabled=true;renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));rebuild();resize();}
gridButton.onclick=()=>grid?leaveGrid():renderGrid();
sheet.onclick=e=>{if(!complete)return;const b=sheet.getBoundingClientRect(),i=Math.floor((e.clientX-b.left)*10/b.width)+Math.floor((e.clientY-b.top)*10/b.height)*10;
 if(roster[i]){leaveGrid();select(roster[i]);}};
let paused=false,t=0,prev=performance.now(),w={bending:0};
const control=document.querySelector('#toggle');control.onclick=()=>{paused=!paused;control.textContent=paused?'Resume wind':'Pause wind';};
function resize(){if(grid)return;const x=mount.clientWidth,y=mount.clientHeight;renderer.setSize(x,y);camera.aspect=x/y;camera.updateProjectionMatrix();}
new ResizeObserver(resize).observe(mount);resize();
function frame(now){
 if(grid){prev=now;requestAnimationFrame(frame);return;}
 const dt=Math.min(.038,(now-prev)/1000);prev=now;
 if(!paused){t+=dt;if(stage>=9)w=windStep(w,dt,t,stage>=10);uniforms.air.value=w.bending;uniforms.time.value=t;}
 if(q.get('capture')!=='1')renderer.render(scene,camera);document.body.dataset.spruceStage=stage;document.body.dataset.wind=w.bending.toFixed(5);
 requestAnimationFrame(frame);
}requestAnimationFrame(frame);

if(q.get('grid')==='1')renderGrid();

if(q.get('capture')==='1')globalThis.r7ReviewShot=(seconds)=>{const a=seconds*.24+.3;camera.position.set(1.16*Math.cos(a),1.28+.08*Math.sin(a),1.16*Math.sin(a));camera.lookAt(0,.85,0);renderer.render(scene,camera);};
