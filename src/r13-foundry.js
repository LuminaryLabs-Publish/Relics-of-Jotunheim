import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {enemyCatalog,getEnemiesForRegion,resolveEnemyRecipe} from './r13-enemy-catalog.js';
import {createR13EnemyModel,describeR13EnemyModel} from './r13-enemy-model.js';
import {parseModelSeed} from './r16-brine-variant.js';
import {preloadBrineCrawler,warmBrineCrawler} from './r15-brine-crawler.js';
import {createR13FrameRenderer} from './r13-render.js';
const by=id=>document.getElementById(id),viewport=by('viewport');
const params=new URL(location.href).searchParams;
let variantSeed=parseModelSeed(params.get('modelSeed'))??0;
by('variant-seed').value=String(variantSeed);
if(params.get('reel')==='1')viewport.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-height:none;min-height:0;z-index:100';
const scene=new T.Scene();scene.background=new T.Color(0x1b363e);
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(viewport.clientWidth,viewport.clientHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
viewport.append(renderer.domElement);
renderer.info.autoReset=false;
const post=createR13FrameRenderer(T,renderer,{tier:'balanced'});
const camera=new T.PerspectiveCamera(37,1,.02,60);
const hemi=new T.HemisphereLight(0xe3fbff,0x524744,2.25);scene.add(hemi);
const sun=new T.DirectionalLight(0xffdeb2,3.35);sun.position.set(-3,6,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const rim=new T.DirectionalLight(0xa6e5fb,2.2);rim.position.set(2,4,-4);scene.add(rim);
if(params.get('reelFast')==='1'){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;sun.shadow.mapSize.set(256,256);}
const plane=new T.Mesh(new T.CircleGeometry(4,64),new T.MeshStandardMaterial({color:0x25434b,roughness:.9}));plane.rotation.x=-Math.PI/2;plane.position.y=-.045;plane.receiveShadow=true;scene.add(plane);
let index=0,selected=null,model=null,modelDescription=null,angle=Math.PI,drag=null,rotating=true,windup=false,fixture=false,animationPhase=0,shotSpeed=0,captureZoom=1;
const regions=['Hymir’s Hall','Giant Highlands','Pursuit Pass','Broken Crossings','Serpent Coast','Escape Ridge'];
regions.forEach((r,i)=>by('region').add(new Option(r,String(i))));
function choose(profile){
 if(!profile)return;
 if(model){scene.remove(model.group);model.dispose?.();}
 selected=profile;
 const recipe=resolveEnemyRecipe(profile.id,90121+109*profile.region);
 model=createR13EnemyModel(recipe,{variantSeed});modelDescription=model.description;scene.add(model.group);
 const game=new URL('./',location.href);game.searchParams.set('expedition',String(profile.region));
 if(variantSeed)game.searchParams.set('modelSeed',String(variantSeed));by('variant-play').href=game.href;
 by('rival').value=profile.id;by('export-note').textContent='';
 by('name').textContent=profile.name;
 by('role').textContent=(profile.description??profile.role??'');
 const list={'Asset seed':variantSeed||'Original',Anatomy:modelDescription.form,Height:modelDescription.height.toFixed(2)+' m',Wardrobe:Object.values(modelDescription.clothing).filter(Boolean).join(' · '),Equipment:Object.values(modelDescription.equipment).filter(v=>v&&v!=='none').join(' / ')||'Natural',Approach:profile.tactics.mode,Telegraph:profile.tactics.telegraph,Reach:profile.tactics.maxRange+' m',Recovery:profile.tactics.recover+' s'};
 by('stats').replaceChildren(...Object.entries(list).flatMap(([a,b])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=a;dd.textContent=b;return [dt,dd];}));
 for(const b of by('models').children)b.setAttribute('aria-pressed',String(b.dataset.profile===profile.id));
 by('viewport').dataset.profile=profile.id;
}
function setRegion(i,id){
 index=i;const profiles=getEnemiesForRegion(i);by('region').value=String(i);
 by('rival').replaceChildren(...profiles.map(p=>new Option(p.name,p.id)));
 by('models').replaceChildren(...profiles.map(p=>{const b=document.createElement('button');b.type='button';b.textContent=p.name;b.dataset.profile=p.id;b.onclick=()=>choose(p);return b;}));
 choose(profiles.find(p=>p.id===id)??profiles[0]);
}
function setAngle(a){angle=a;rotating=false;by('rotate').textContent='Spin model';}
function draw(time=0){
 if(!model)return;
 const h=modelDescription.height,d=(h*2.15+.65)*captureZoom;
 camera.position.set(Math.sin(angle)*d,h*.73+.24,Math.cos(angle)*d);
 camera.lookAt(0,h*.46,0);
 plane.position.y=selected.id==='brine-crawler'&&model.group.userData.model.art?-.007:-.045;
 model.update?.({time,cadence:shotSpeed>0?1.2:0,speed:shotSpeed,phase:windup?'windup':'idle',phaseProgress:animationPhase,hit:false,dt:1/60});
 renderer.info.reset();post.render(()=>renderer.render(scene,camera));
}
function setVariant(raw,save=false){
 const n=parseModelSeed(raw);if(n===undefined)return;
 variantSeed=n;by('variant-seed').value=String(n);
 if(save){const url=new URL(location.href);if(n)url.searchParams.set('modelSeed',String(n));else url.searchParams.delete('modelSeed');url.searchParams.set('model',selected.id);history.replaceState(null,'',url);}
 choose(selected);
}
by('export-rival').onclick=async e=>{
 if(!model)return;
 const button=e.currentTarget;button.disabled=true;const target=model,name=selected.id,seed=variantSeed;
 try{
  if(name==='brine-crawler'&&!target.group.userData.model.art){
   await preloadBrineCrawler();await Promise.resolve();
   if(!target.group.userData.model.art)throw Error('Select Brine Crawler again after the asset loads.');
  }
  // GLTFExporter captures a review pose; the procedural controller stays in the game.
  const raw=await new GLTFExporter().parseAsync(target.group,{binary:true,onlyVisible:true});
  const url=URL.createObjectURL(new Blob([raw],{type:'model/gltf-binary'}));const a=document.createElement('a');
  a.href=url;a.download=name+'-seed-'+seed+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);
  if(model===target)by('export-note').textContent='Exported '+a.download;
 }catch(error){by('export-note').textContent='Export failed: '+error.message;}
 finally{button.disabled=false;}
};
by('set-seed').onclick=()=>{if(by('variant-seed').reportValidity())setVariant(by('variant-seed').value,true);};
by('next-seed').onclick=()=>setVariant((variantSeed+1)>>>0,true);
by('variant-seed').onkeydown=e=>{if(e.key==='Enter')by('set-seed').click();};
by('region').onchange=e=>setRegion(+e.target.value);
by('rival').onchange=e=>choose(getEnemiesForRegion(index).find(p=>p.id===e.target.value));
by('front').onclick=()=>setAngle(Math.PI);by('side').onclick=()=>setAngle(Math.PI/2);by('back').onclick=()=>setAngle(0);
by('rotate').onclick=()=>{rotating=!rotating;by('rotate').textContent=rotating?'Pause rotation':'Spin model';};
by('windup').onclick=()=>{windup=!windup;animationPhase=.71;by('windup').textContent=windup?'Neutral pose':'Telegraph pose';};
renderer.domElement.onpointerdown=e=>{renderer.domElement.setPointerCapture(e.pointerId);drag=e.clientX;setAngle(angle);};
renderer.domElement.onpointermove=e=>{if(drag!==null){angle-=(e.clientX-drag)*.011;drag=e.clientX;}};
renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>drag=null;
new ResizeObserver(()=>{const {clientWidth:w,clientHeight:h}=viewport;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);if(fixture)draw();}).observe(viewport);
const initial=enemyCatalog.find(p=>p.id===params.get('model'));setRegion(initial?.region??0,initial?.id);
if(params.get('capture')==='1'){
 await preloadBrineCrawler().catch(()=>{});
 fixture=true;globalThis.rojFoundryShot=({id,yaw=Math.PI,pose=false,time=.72,progress=.71,speed=0,jpeg=false,zoom=1,seed=variantSeed})=>{
  const record=enemyCatalog.find(x=>x.id===id);if(!record)throw Error('Unknown rival');const n=parseModelSeed(seed)??0;const change=n!==variantSeed;variantSeed=n;if(record.id!==selected.id)setRegion(record.region,record.id);else if(change)choose(record);
  camera.aspect=viewport.clientWidth/viewport.clientHeight;camera.updateProjectionMatrix();
  windup=pose;animationPhase=progress;shotSpeed=speed;captureZoom=Math.min(1.5,Math.max(.76,zoom));setAngle(yaw);draw(time);renderer.getContext().finish();
  return {id,seed:variantSeed,art:model.group.userData.model.art??'existing',form:modelDescription.form,triangles:renderer.info.render.triangles,aa:post.stats(),image:renderer.domElement.toDataURL(jpeg?'image/jpeg':'image/png',.93)};
 };
}else{
 warmBrineCrawler();
 let last=performance.now();renderer.setAnimationLoop(t=>{if(rotating)angle+=Math.min(40,t-last)*.00036;last=t;draw(t/1000);});
}
