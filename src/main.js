import {mountOpeningMenu,openingPose} from './runtime/opening-kit.js';
import {MAIN_CHARACTER} from './character-kit/main-character.js';
import {mountCharacterMenu} from './runtime/character-menu.js';
import {createFoundryCharacter} from './character-kit/index.js';
import {makeR16EnvironmentVariant} from './r16-environment-variants.js';
import {parseModelSeed} from './r16-brine-variant.js';
import {warmBrineCrawler} from './r15-brine-crawler.js';
import {createR14FieldEnemies} from './r14-field-enemies.js';
import {createR13EnemyModel} from './r13-enemy-model.js';
import {resolveEnemyRecipe} from './r13-enemy-catalog.js';
import {createR13Hunt} from './r13-hunt.js';
import {createR13FrameRenderer} from './r13-render.js';
import {createR11Sky} from './r11-sky-kit.js';
import {pickR11Pass} from './r11-render-profile.js';
import {createExpeditionVolume} from './r9-volume-kit.js';
import * as THREE from 'three';
import { mountExpedition } from './expedition.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createGameEngine, setFighterAsset } from './engine.js';
import { createPlayerMotion } from './movement/player-motion.js';
import { installPointerLook } from './runtime/pointer-look.js';
import { createFixedStepper } from './runtime/fixed-step.js';
import { FIGHTER_ASSETS, REQUIRED_FIGHTER_CLIPS, fighterLoadOrder } from './gameplay/fighter-assets.js';
import { createHeadLook } from './animation/head-look.js';
import { createArticulatedFighter } from './animation/articulated-fighter.js';
import { createCombatState, playerStrike, enemyStrike, claimRelic } from './gameplay/combat-state.js';
import { createPlayerActionController } from './gameplay/player-action-controller.js';
import { createCameraState, orbitCamera, zoomCamera, updateCamera, desiredCameraPosition, cameraPose, shoulderTarget, resolveCameraDistance, resolveCameraObstruction, clamp } from './movement/third-person-camera.js';

// ROJ-0011: NexusEngine owns Actor, Motion and World Contact.
// Three.js renders only the contact-corrected authoritative locomotion state.
const engine=createGameEngine(),host=document.getElementById('app');
const params=new URL(location.href).searchParams;
const review=params.get('review')==='1',reviewBudget=review&&params.get('reviewBudget')==='1',captureBudget=review&&params.get('reviewBudget')==='2';
const modelSeed=parseModelSeed(params.get('modelSeed'));
const renderTier=params.get('volume')??'balanced';
const passNumber=Number(params.get('r14Pass')??import.meta.env.VITE_ROJ_PASS??5);
const r14Pass=params.get('legacy')==='1'?0:Math.max(0,Math.min(5,Number.isFinite(passNumber)?Math.trunc(passNumber):5));
const isCapture=['r7','r8','r9','r11','r12','r13','r14'].includes(params.get('capture'));
const screenCap=renderTier==='low'?1:1.5;
const scene=new THREE.Scene();scene.background=new THREE.Color('#667d86');
scene.fog=new THREE.Fog('#667d86',26,90);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,150);
const renderer=new THREE.WebGLRenderer({antialias:params.get('aa')==='off'||params.get('legacy')==='1',preserveDrawingBuffer:isCapture||review});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,screenCap));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=!reviewBudget&&!captureBudget;renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
const frameOutput=createR13FrameRenderer(THREE,renderer,{tier:renderTier,mode:params.get('aa')??(params.get('legacy')==='1'?'off':null)});
const hemi=new THREE.HemisphereLight(0xdde8ff,0x42403c,2.0);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe8c5,2.6);sun.position.set(-9,16,8);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-24;sun.shadow.camera.right=24;
sun.shadow.camera.top=24;sun.shadow.camera.bottom=-24;scene.add(sun);
const mat=(c,roughness=1)=>new THREE.MeshStandardMaterial({color:c,roughness});
const floor=new THREE.Mesh(new THREE.CircleGeometry(23,80),mat('#66736a'));floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
const ring=new THREE.Mesh(new THREE.TorusGeometry(19,.24,8,80),mat('#b9a47c'));ring.rotation.x=Math.PI/2;ring.position.y=.08;scene.add(ring);
const stones=new THREE.Group();scene.add(stones);
for(let i=0;i<26;i++){const angle=i*Math.PI*2/26,r=21+(i%3)*.65;
 const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(.6+(i%4)*.15,0),mat(i%2?'#687176':'#85817b'));
 stone.position.set(Math.cos(angle)*r,.35,Math.sin(angle)*r);stone.scale.set(1,.65,1);
 stone.castShadow=true;stones.add(stone);
}
const dummy=new THREE.Group();scene.add(dummy);dummy.position.set(0,0,-7);
if(modelSeed){const o=makeR16EnvironmentVariant('training-dummy',modelSeed);o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;}});dummy.add(o);}
else {
const pole=new THREE.Mesh(new THREE.CylinderGeometry(.16,.21,2.1,8),mat('#85664b'));pole.position.y=1.05;pole.castShadow=true;dummy.add(pole);
const head=new THREE.Mesh(new THREE.SphereGeometry(.38,12,8),mat('#bba47d'));head.position.y=2.3;head.castShadow=true;dummy.add(head);
const arms=new THREE.Mesh(new THREE.BoxGeometry(1.25,.14,.16),mat('#85664b'));arms.position.y=1.45;dummy.add(arms);
}

// A distinct enemy encounter; NexusEngine remains authoritative for player motion.
const foe=new THREE.Group();scene.add(foe);
foe.position.set(-5,0,-7);
const arenaRival=createR13EnemyModel(resolveEnemyRecipe('bench-wall',90121),{variantSeed:modelSeed});
foe.add(arenaRival.group);
const enemyHealthBack=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.09),new THREE.MeshBasicMaterial({color:0x241d1b,side:THREE.DoubleSide}));
enemyHealthBack.position.y=2.92;foe.add(enemyHealthBack);
const enemyHealthFill=new THREE.Mesh(new THREE.PlaneGeometry(1.16,.065),new THREE.MeshBasicMaterial({color:0xc1554c,side:THREE.DoubleSide}));
enemyHealthFill.position.set(0,2.92,.005);foe.add(enemyHealthFill);
const foeSpawn=new THREE.Vector3(-5,0,-7);
const relic=new THREE.Group();scene.add(relic);
if(modelSeed){const o=makeR16EnvironmentVariant('relic',modelSeed);o.position.y=-.41;relic.add(o);relic.visible=false;}else{
const relicCore=new THREE.Mesh(new THREE.IcosahedronGeometry(.3,1),new THREE.MeshStandardMaterial({
 color:0xeec56b,metalness:.9,roughness:.18,emissive:0x543a0e,emissiveIntensity:.5
}));
relicCore.castShadow=true;relic.add(relicCore);
const relicHalo=new THREE.Mesh(new THREE.TorusGeometry(.4,.035,8,32),mat('#d4b568'));
relic.add(relicHalo);relic.visible=false;
}
let combat=createCombatState(),strikeFlash=0,receivedFlash=0;
const expeditionIndex=params.has('expedition')?Number(params.get('expedition')):(params.has('arena')||params.has('fighter')||isCapture||params.has('legacy')?-1:0);
if(expeditionIndex===4)warmBrineCrawler();
let expedition=null,volume=null,sky=null,captureTime=null,hunt=null,fieldEnemies=null;
const renderPass=params.get('legacy')==='1'?0:pickR11Pass(params.get('r11Pass'));
if(Number.isInteger(expeditionIndex)&&expeditionIndex>=0&&expeditionIndex<6){
 const response=await fetch(import.meta.env.BASE_URL+'expedition/content.json');
 if(!response.ok)throw new Error('Prebuilt expedition data unavailable');
 const data=await response.json();expedition=await mountExpedition({scene,host,data,chapter:expeditionIndex,renderer,hemi,sun,renderPass,renderTier,r14Pass,modelSeed,captureBudget,worldPass:Math.min(10,Math.max(1,Math.trunc(Number(params.get('worldPass'))||10)))});
 for(const item of [floor,ring,stones,dummy,foe,relic])item.visible=false;
 camera.far=255;camera.updateProjectionMatrix();
 hunt=createR13Hunt({scene,host,expedition,chapter:expeditionIndex,seed:data.seed,variantSeed:modelSeed,capture:isCapture&&params.get('captureHud')!=='1'});
 if(r14Pass>=4)fieldEnemies=createR14FieldEnemies({scene,host,expedition,chapter:expeditionIndex,seed:data.seed,variantSeed:modelSeed,capture:isCapture&&params.get('captureHud')!=='1',excluded:expedition.enemyExclusions});
 if(renderPass)sky=createR11Sky(scene,sun,expeditionIndex,renderPass);
 renderer.info.autoReset=false;
 if(renderTier!=='off'){
  volume=await createExpeditionVolume(renderer,sun,expeditionIndex,{quality:renderTier,pass:params.get('lightPass')??10,r11Pass:renderPass,base:import.meta.env.BASE_URL});
 }
}
const motion=expedition?createPlayerMotion(engine,{sample:expedition.sample,boundaryRadius:0,travelFactor:expedition.travel,constrain:expedition.camp.constrain}):createPlayerMotion(engine);
const controller=createPlayerActionController();
let controllerResult={blocking:false,intent:{sprint:false}};
let state=motion.getState(),character=null,mixer=null,headLook=null,articulated=null;
let creatorPaused=false,openingMenu=null,menuRendered=false;
let actions=new Map(),current='',heavyLandingUntil=0,activeFighterVersion='loading';
const keys=new Set(),pressed=new Set(),fixed=createFixedStepper();
const cameraState=createCameraState(),cameraRay=new THREE.Raycaster();
const focusVec=new THREE.Vector3(),wishVec=new THREE.Vector3(),rayDirection=new THREE.Vector3();
function releaseInput(){keys.clear();pressed.clear();controller.clearBuffers();fixed.clearDebt();}
addEventListener('keydown',e=>{
 if(e.repeat||creatorPaused||openingMenu&&openingMenu.state!=='playing')return;
 const k=e.key.toLowerCase();
 if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 if(!keys.has(k))pressed.add(k);
 keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
renderer.domElement.addEventListener('wheel',e=>{
 e.preventDefault();zoomCamera(cameraState,e.deltaY);
},{passive:false});

// The reticle is visual only; it never captures mouse or changes hit logic.
const reticle=document.createElement('div');
reticle.id='roj-center-reticle';reticle.setAttribute('aria-hidden','true');
reticle.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:6px;height:6px;border-radius:50%;background:#fff;pointer-events:none;z-index:5';
host.appendChild(reticle);
const hud=document.createElement('div');
hud.style.cssText='position:fixed;left:18px;top:18px;max-width:440px;color:#f3e9d8;background:#111c22dd;border-left:3px solid #b68e57;padding:14px 18px;font:13px/1.55 system-ui;pointer-events:none';
hud.innerHTML='<strong style="font-size:16px">RELICS OF JOTUNHEIM</strong><div id="roj-combat">Health 100 · Rival 100</div><div id="roj-stamina">Stamina 100 / 100</div><div id="roj-status">Loading fighter…</div><small>WASD move · Mouse look · F strike · Q block · Shift sprint · Alt dodge · R restart</small>';
host.appendChild(hud);
const pointerPrompt=document.createElement('div');
pointerPrompt.id='roj-pointer-prompt';
pointerPrompt.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:10px 16px;background:#101b23e8;color:#f3e9d8;border:1px solid #b68e57;border-radius:6px;font:14px system-ui;pointer-events:none;text-align:center';
host.appendChild(pointerPrompt);
const pointer=installPointerLook({canvas:renderer.domElement,documentRef:document,windowRef:window,
 onOrbit:(dx,dy)=>orbitCamera(cameraState,dx,dy),onRelease:releaseInput,
 onStatus:({locked,message})=>{pointerPrompt.textContent=message;pointerPrompt.style.opacity=locked?'.6':'1';}});
const status=hud.querySelector('#roj-status');
const combatStatus=hud.querySelector('#roj-combat');
const staminaStatus=hud.querySelector('#roj-stamina');
const clipNames=REQUIRED_FIGHTER_CLIPS;
const loader=new GLTFLoader();
// All edition URLs are static so Vite includes each GLB in the Pages bundle.
// Use ?fighter=pass32 to compare the stable baseline and ?fighter=pass43 for the
// quarantined four-hinge experiment. Pass 45 is the default feedback edition.
const fighterSources=new Map([
 [FIGHTER_ASSETS.preferred,{path:FIGHTER_ASSETS.preferred,label:'Pass 45 tan anatomy + briefs',url:new URL('../assets/glb/fighter-pass45-tan-anatomy-briefs.glb',import.meta.url).href}],
 [FIGHTER_ASSETS.fallback,{path:FIGHTER_ASSETS.fallback,label:'Pass 32 fallback',url:new URL('../assets/glb/fighter-anatomical-pass32-REVIEW.glb',import.meta.url).href}],
 [FIGHTER_ASSETS.legacyFallback,{path:FIGHTER_ASSETS.legacyFallback,label:'v2 fallback',url:new URL('../assets/glb/fighter-rigged-v2.glb',import.meta.url).href}],
 [FIGHTER_ASSETS.experimental,{path:FIGHTER_ASSETS.experimental,label:'Pass 43 experimental',url:new URL('../assets/glb/fighter-pass43-elbow-knee-rig-animated.glb',import.meta.url).href}]
]);
const savedCharacter=()=>{try{return JSON.parse(localStorage.getItem('roj-main-character-v3')||'null');}catch{return null;}};
const solveIK=engine.n.twoBoneIk.solveTwoBoneIK;
function installPlayable(recipe){
 const next=createFoundryCharacter(recipe,{solveIK});
 if(next.jointCount<20){next.dispose();throw Error('Incomplete character rig.');}
 if(articulated?.dispose)articulated.dispose();else character?.removeFromParent();
 mixer?.stopAllAction();mixer=null;
 articulated=next;character=next.scene;scene.add(character);
 character.position.set(state.x,state.y,state.z);character.rotation.y=state.heading;
 activeFighterVersion='Character Kit: '+next.recipe.lineage+' · seed '+next.recipe.seed+(next.recipe.age===undefined?'':' · age '+next.recipe.age);
 renderer.domElement.dataset.character=JSON.stringify(next.recipe);
 renderer.domElement.dataset.motionKit=next.motion?.id??'legacy';
 headLook=createHeadLook(character);
}
const requestedFighter=new URLSearchParams(location.search).get('fighter');
// Default: knee/ankle articulated presentation; ?fighter=pass45/pass32/pass43 compares old GLBs.
if(!requestedFighter||requestedFighter==='articulated'){
 try{
  const custom=params.get('character');
  if(custom)try{installPlayable(JSON.parse(custom));}catch(error){console.warn('Invalid custom character; using the default:',error.message);}
  if(!articulated&&!modelSeed){
   try{installPlayable(savedCharacter()??MAIN_CHARACTER);}catch{installPlayable(MAIN_CHARACTER);}
  }
  articulated??=createArticulatedFighter({solveIK,seed:modelSeed});
  if(articulated.recipe)renderer.domElement.dataset.character=JSON.stringify(articulated.recipe);
  if(articulated.jointCount<20)throw new Error('Incomplete anatomical rig');
  character=articulated.scene;scene.add(character);
  if(modelSeed)renderer.domElement.dataset.modelSeed=String(modelSeed);
  headLook=createHeadLook(character);
  if(!articulated.recipe)activeFighterVersion='Articulated anatomical prototype ('+articulated.jointCount+' joints)';
  status.textContent=activeFighterVersion+' · IK gait active';
 }catch(error){
  console.error('Articulated fighter unavailable; restoring legacy GLB:',error);
  articulated=null;character=null;
 }
}
const fighterCandidates=fighterLoadOrder({experimental:requestedFighter==='pass43',stable:requestedFighter==='pass32'})
 .map(path=>fighterSources.get(path));

function loadFighter(index=0){
 if(articulated)return;
 const candidate=fighterCandidates[index];
 if(!candidate){status.textContent='No valid fighter GLB available';return;}
 function tryFallback(reason){
  console.error('ROJ fighter rejected:',candidate.label,reason);
  if(index+1<fighterCandidates.length){
   status.textContent=candidate.label+' unavailable · trying backup';
   loadFighter(index+1);
  }else status.textContent='Fighter GLB load failed: '+String(reason);
 }
 loader.load(candidate.url,gltf=>{
  const loaded=new Map();
  for(const clip of gltf.animations){
   const label=clip.name.split('/').at(-1).trim().toLowerCase().replaceAll(' ','_');
   loaded.set(label,clip);
  }
  const missing=clipNames.filter(x=>!loaded.has(x));
  if(missing.length){tryFallback('Missing clips: '+missing.join(', '));return;}
  // Require an actual skinned humanoid and the known Pass 45 bone hierarchy
  // before replacing the already visible character; invalid assets fall back.
  if(candidate.path===FIGHTER_ASSETS.preferred){
   let skinnedMeshes=0;const bones=new Set();
   gltf.scene.traverse(o=>{if(o.isSkinnedMesh)skinnedMeshes++;if(o.isBone)bones.add(o.name);});
   if(!skinnedMeshes||['root','pelvis','spine','chest','neck','head','l_forearm','r_forearm','l_shin','r_shin'].some(name=>!bones.has(name))){
    tryFallback('Pass 45 skinned anatomy missing');return;
   }
  }
  if(candidate.path===FIGHTER_ASSETS.experimental){
   const hinges=new Set();
   gltf.scene.traverse(o=>{if(o.isBone&&['l_elbow','r_elbow','l_knee','r_knee'].includes(o.name))hinges.add(o.name);});
   if(hinges.size!==4){tryFallback('Pass 43 elbow/knee bones absent');return;}
  }
  if(character){scene.remove(character);mixer?.stopAllAction();}
  character=gltf.scene;
  character.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  scene.add(character);mixer=new THREE.AnimationMixer(character);
  headLook=createHeadLook(character);actions=new Map();current='';
  for(const [label,clip] of loaded)actions.set(label,mixer.clipAction(clip));
  setFighterAsset(engine,candidate.path);
  activeFighterVersion=candidate.label;
  status.textContent=activeFighterVersion+' · 16 animations loaded';
 },undefined,error=>tryFallback(error?.message||String(error)));
}
if(!articulated)loadFighter();
const creator=(!isCapture||params.get('captureHud')==='1')?mountCharacterMenu({host:hud,recipe:()=>articulated?.recipe??MAIN_CHARACTER,
 pause:value=>{creatorPaused=value;if(value)pointer.exit();releaseInput();},
 apply:recipe=>{installPlayable(recipe);const url=new URL(location.href);url.searchParams.delete('fighter');url.searchParams.delete('character');history.replaceState(null,'',url);try{localStorage.setItem('roj-main-character-v3',JSON.stringify(articulated.recipe));}catch{}}}):null;

function animate(name){
 if(!mixer||current===name)return;
 const next=actions.get(name);if(!next)return;
 const prior=actions.get(current);
 if(prior)prior.fadeOut(.15);
 next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(.15).play();
 current=name;
}
const normalTitle=!review&&!isCapture&&!params.has('play')&&!params.has('arena')&&!params.has('expedition')&&!params.has('fighter')&&!params.has('legacy')&&expedition;
if(normalTitle){
 const controls=()=>[hud,pointerPrompt,reticle,expedition.hud,hunt?.hud,...host.querySelectorAll('#settlement')].filter(Boolean);
 const view=(show)=>{for(const item of controls())item.style.visibility=show?'':'hidden';};
 view(false);
 openingMenu=mountOpeningMenu({host,onCreator:()=>creator?.show(),onPause:()=>{releaseInput();menuRendered=false;},
  onPlay:()=>{captureTime=null;view(true);releaseInput();reset();renderer.shadowMap.needsUpdate=true;}});
}
const clock=new THREE.Clock();
function reset(){
 hunt?.reset();fieldEnemies?.reset();
 motion.reset();fixed.reset();state=motion.getState();
 controller.reset();controllerResult={blocking:false,intent:{sprint:false}};
 heavyLandingUntil=0;current='';
 combat=createCombatState();strikeFlash=0;receivedFlash=0;
 foe.position.copy(foeSpawn);foe.visible=true;relic.visible=false;
 if(character)character.position.set(0,0,0);
 mixer?.stopAllAction();headLook?.reset();articulated?.reset();
 // Keep user's preferred yaw/pitch/zoom on restart.
 keys.clear();pressed.clear();
}
function collisionCameraDistance(){
 const aim=shoulderTarget(cameraState,cameraState.focus);
 focusVec.set(aim.x,aim.y,aim.z);
 const wish=desiredCameraPosition(cameraState,cameraState.focus);
 wishVec.set(wish.x,wish.y,wish.z);rayDirection.copy(wishVec).sub(focusVec);
 const length=rayDirection.length();if(length<.001)return cameraState.distance;
 cameraRay.set(focusVec,rayDirection.multiplyScalar(1/length));cameraRay.near=.1;cameraRay.far=length;
 const hits=cameraRay.intersectObjects(expedition?expedition.cameraMeshes():[stones,dummy],true);
 return resolveCameraObstruction(cameraState,{
  meshDistance:Math.min(hits[0]?.distance??Infinity,expedition?.propClearance.near(focusVec,wishVec)??Infinity),
  sample:expedition?(x,z)=>expedition.worldStream.at(x,z).height:undefined,
 });
}
const cameraCapture=isCapture&&expedition;
if(cameraCapture&&params.get('capture')!=='r7'){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;}
let lastCapturePatch, fixedCaptureView=false,lastHud=-Infinity;
const perfEnabled=params.get('perf')==='1';
const samples=[];
if(perfEnabled)globalThis.rojFrameEvidence=()=>samples.slice();
function frameSample(kind,start,extra={}){
 if(!perfEnabled)return;
 const sample={kind,ms:performance.now()-start,...extra};
 if(samples.length>=720)samples.shift();
 samples.push(sample);
}
if(cameraCapture&&perfEnabled)globalThis.rojCaptureFinish=()=>renderer.getContext().finish();
if(cameraCapture)globalThis.r7WorldShot=({eye,look,delta=.016,time=null})=>{
 captureTime=Number.isFinite(time)?time:null;
 fixedCaptureView=['r9','r11','r12','r13','r14'].includes(params.get('capture'))?{x:eye[0],z:eye[2]}:false;
 const y=expedition.sample(eye[0],eye[2]).groundHeight+eye[1];
 const ty=expedition.sample(look[0],look[2]).groundHeight+look[1];
 camera.position.set(eye[0],y,eye[2]);
 if(['r12','r13','r14'].includes(params.get('capture')))expedition.propClearance.clearEye(camera.position,focusVec.set(look[0],ty,look[2]));
 camera.lookAt(look[0],ty,look[2]);
 expedition.thicket.view(eye[0],eye[2]);
 expedition.grassView?.(eye[0],eye[2]);
 expedition.worldStream?.update(eye[0],eye[2],{eager:true,delta});
 if(['r9','r11','r12','r13','r14'].includes(params.get('capture'))){
  const patch=[Math.floor(eye[0]/48),Math.floor(eye[2]/48)].join(':');
  if(patch!==lastCapturePatch){renderer.shadowMap.needsUpdate=true;lastCapturePatch=patch;}
 }
 renderGame();
};
function renderGame(){
 const start=perfEnabled?performance.now():0;
 const time=captureTime??performance.now()/1000;
 if(expedition)renderer.info.reset();
 sky?.update(camera,time);
 frameOutput.render(()=>{if(volume)volume.render(scene,camera,time);else renderer.render(scene,camera);});
 frameSample('renderCPU',start,{draws:renderer.info.render.calls,triangles:renderer.info.render.triangles});
 const stamp=performance.now();
 if(expedition&&(cameraCapture||stamp-lastHud>=160)){
  lastHud=stamp;
  renderer.domElement.dataset.antialias=JSON.stringify(frameOutput.stats());
  expedition.hud.dataset.productionPass=String(r14Pass);
  if(fieldEnemies)expedition.hud.dataset.fieldRivals=JSON.stringify(fieldEnemies.stats());
  expedition.hud.dataset.volume=JSON.stringify(volume?.stats()??{enabled:false});
  expedition.hud.dataset.renderPass=JSON.stringify({renderPass,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,sky:sky?.stats()??null,foliage:expedition.thicket.stats(),world:expedition.worldStream.stats()});
 }
}
function renderOpeningPose(pose){
 if(!expedition||!pose)return;
 const [x,y,z]=pose.eye,[u,v,w]=pose.look;
 camera.position.set(x,expedition.sample(x,z).groundHeight+y,z);
 camera.lookAt(u,expedition.sample(u,w).groundHeight+v,w);
 expedition.thicket.view(x,z);
 expedition.grassView?.(x,z);
 expedition.worldStream.update(x,z,{delta:.033});
 renderer.shadowMap.needsUpdate=true;
 renderGame();
}
let previousFrame=0,reviewTime=0;
function frame(stamp=performance.now(),manualDelta=null){
 if(!review)requestAnimationFrame(frame);
 if(creatorPaused){clock.getDelta();return;}
 if(openingMenu&&openingMenu.state!=='playing'){
  const observed=openingMenu.state,view=openingMenu.tick(clamp(clock.getDelta(),0,.1));
  if(view&&(!menuRendered||observed==='opening')){
   expedition.camp.preview(view.time);
   if(character){character.position.set(0,expedition.sample(0,0).groundHeight,0);articulated?.update({dt:.033,action:'idle',state:{x:0,z:0,grounded:true}});}
   renderOpeningPose(view);menuRendered=true;
  }
  return;
 }
 if(perfEnabled&&previousFrame>0&&!cameraCapture){
  if(samples.length>=720)samples.shift();
  samples.push({kind:'rafInterval',ms:stamp-previousFrame});
 }
 previousFrame=stamp;
 if(cameraCapture&&fixedCaptureView&&keys.size===0&&!pressed.size){clock.getDelta();return;}
 const dt=manualDelta??clamp(clock.getDelta(),0,.1),now=review?reviewTime:performance.now()/1000;
 if(pressed.has('r')){reset();}
 if(pressed.has('v')){cameraState.yaw=state.heading;pressed.delete('v');}
 if(fixedCaptureView&&keys.size)fixedCaptureView=false;
 const expeditionStarted=perfEnabled?performance.now():0;
 const echoed=pressed.has('g');
 hunt?.input(state,pressed);
 if(!hunt?.active())fieldEnemies?.input(state,pressed);
 expedition?.update(state,dt,pressed,keys,fixedCaptureView||null);
 if(expedition&&perfEnabled)frameSample('expeditionUpdate',expeditionStarted);
 if(pressed.has('g'))pressed.delete('g');
 if(pressed.has('e')){
  if(!expedition&&claimRelic(combat,Math.hypot(state.x-relic.position.x,state.z-relic.position.z)))relic.visible=false;
  pressed.delete('e');
 }
 const crouch=keys.has('c'),sprint=keys.has('shift')&&!crouch;
 const input={forward:keys.has('w'),backward:keys.has('s'),left:keys.has('a'),right:keys.has('d'),
  sprint,crouch,block:keys.has('q'),cameraYaw:cameraState.yaw};
 let wasHeavyLanding=false;
 let echoPending=echoed;
 const {steps}=fixed.advance(dt,(stepDt,_index,simTime)=>{
  const before=state;
  controllerResult=controller.tick({...input,jumpPressed:pressed.has(' '),
   dodgePressed:pressed.has('alt'),attackPressed:pressed.has('f')},stepDt,
   {motion:state,combatResult:hunt?.status()??combat.result});
  const disabled=hunt?.status()==='defeat';
  state=motion.tick(disabled?{cameraYaw:cameraState.yaw}:controllerResult.intent,stepDt);
  hunt?.tick(state,controllerResult,stepDt,echoPending);
  fieldEnemies?.tick(state,controllerResult,stepDt,echoPending,hunt?.active()||disabled);
  echoPending=false;
  if(!expedition&&controllerResult.strike){
   const dx=foe.position.x-state.x,dz=foe.position.z-state.z;
   const range=Math.hypot(dx,dz);
   const forwardX=-Math.sin(state.heading),forwardZ=-Math.cos(state.heading);
   const facing=range<.001||(dx*forwardX+dz*forwardZ)/range>0.05;
   const strike=playerStrike(combat,simTime,facing?range:Infinity);
   if(strike.hit)strikeFlash=.2;
  }
  // Rival movement and damage share the player’s fixed clock.
  if(!expedition&&combat.result==='active'){
    const dx=state.x-foe.position.x,dz=state.z-foe.position.z;
    const gap=Math.hypot(dx,dz);
    if(gap>1.55&&gap<30){
     const speed=Math.min((gap-1.55)/stepDt,1.35);
     foe.position.x+=dx/gap*speed*stepDt;
     foe.position.z+=dz/gap*speed*stepDt;
    }
    if(gap>.001)foe.rotation.y=Math.atan2(-dx,-dz);
    const hit=enemyStrike(combat,simTime,gap,controllerResult.blocking);
    if(hit.hit)receivedFlash=.3;
  }
  if(!before.grounded&&state.grounded&&before.vy<-6)wasHeavyLanding=true;
  pressed.delete(' ');pressed.delete('alt');pressed.delete('f');
  engine.tick(stepDt);
 });
 if(wasHeavyLanding)heavyLandingUntil=now+.34;
 strikeFlash=Math.max(0,strikeFlash-dt);
 receivedFlash=Math.max(0,receivedFlash-dt);
 enemyHealthFill.scale.x=Math.max(.001,combat.enemyHealth/100);
 enemyHealthFill.position.x=-(1-combat.enemyHealth/100)*.58;
 enemyHealthBack.quaternion.copy(camera.quaternion);
 enemyHealthFill.quaternion.copy(camera.quaternion);
 foe.visible=!expedition&&combat.enemyHealth>0;
 if(foe.visible)arenaRival.update({time:now,dt,speed:Math.hypot(foe.position.x-state.x,foe.position.z-state.z)>1.65?1.35:0,cadence:1.2,phase:receivedFlash>.19?'active':receivedFlash>0?'recovery':'idle',phaseProgress:Math.max(0,1-receivedFlash/.3),hit:strikeFlash>0});
 if(combat.result==='victory'){
  relic.position.set(foe.position.x,1.0+Math.sin(now*2)*.15,foe.position.z);
  relic.rotation.y+=dt*1.2;relic.visible=true;
 }else if(combat.result!=='active')relic.visible=false;
 const combatLabel=combat.result==='complete'?'RELIC SECURED — R to replay':
  combat.result==='victory'?'RIVAL DEFEATED — collect relic with E':
  combat.result==='defeat'?'DEFEAT — R to retry':
  'Health '+combat.playerHealth+' / 100 · Rival '+combat.enemyHealth+' / 100'+
  (receivedFlash>0?' · HIT!':strikeFlash>0?' · STRIKE!':'');
 if(!expedition&&combatStatus.textContent!==combatLabel)combatStatus.textContent=combatLabel;
 const staminaLabel='Stamina '+Math.ceil(controller.getState().stamina)+' / '+controller.getState().maxStamina;
 if(staminaStatus.textContent!==staminaLabel)staminaStatus.textContent=staminaLabel;
 // If <1/60s elapsed, keep jump/dodge edges queued until simulation advances.
 if(steps>0){pressed.clear();}
 const desired=controller.animation(state,{crouch,sprint:controllerResult.intent.sprint},now<heavyLandingUntil);
 if(!articulated)animate(desired);
 if(character){
  character.position.set(state.x,state.y,state.z);
  character.rotation.y=state.heading;
 }
 headLook?.beforeAnimation();
 if(articulated)articulated.update({dt,state,action:desired,attack:controllerResult.attack,sample:expedition?.sample});
 else mixer?.update(dt);
 headLook?.afterAnimation({cameraYaw:cameraState.yaw,cameraPitch:cameraState.pitch,
  bodyHeading:state.heading,action:desired,locked:pointer.locked||pointer.dragging,dt});
 updateCamera(cameraState,state,dt);
 const distance=resolveCameraDistance(cameraState,collisionCameraDistance(),dt,{allowNear:true});
 if(distance<cameraState.distance){
  const limited=desiredCameraPosition(cameraState,cameraState.focus,distance,{allowNear:true});
  cameraState.position.x=limited.x;cameraState.position.y=limited.y;cameraState.position.z=limited.z;
 }
 const pose=cameraPose(cameraState);
 camera.position.set(pose.position.x,pose.position.y,pose.position.z);
 camera.lookAt(pose.target.x,pose.target.y,pose.target.z);
 if(character){
  const label='Model: '+activeFighterVersion+' · Action: '+desired+' · Clips: '+(articulated?'procedural gait':actions.size)+
   ' · Grounded: '+state.grounded+' · Head: '+(headLook?'tracked':'camera only');
  if(status.textContent!==label)status.textContent=label;
 }
 if(!cameraCapture&&!review)renderGame();
}
if(expedition){
 combatStatus.hidden=true;
 const nodes=[...host.querySelectorAll('small')];
 for(const el of nodes)if(el.childElementCount===0&&el.textContent.includes('F strike'))el.textContent='WASD move · Shift sprint · Space jump · F strike · Q block · Alt dodge · J hunt · R camp';
}
if(review){
 // Desktop regression/capture mode. Replay real game input and fixed simulation
 // without tying game time to the speed of the software renderer.
 globalThis.rojReview=({seconds=.1,render=false,look,hideHud=false}={})=>{
  if(Array.isArray(look)&&look.every(Number.isFinite)){
   const yaw=look[0],pitch=look[1];
   orbitCamera(cameraState,(yaw-cameraState.yaw)/cameraState.sensitivity,(cameraState.pitch-pitch)/cameraState.sensitivity);
  }
  const total=clamp(seconds,0,3),count=Math.ceil(total*30);
  for(let i=0;i<count;i++){const d=total/count;reviewTime+=d;frame(reviewTime*1000,d);}
  if(render){captureTime=reviewTime;renderGame();}
  return {time:reviewTime,position:[state.x,state.y,state.z],heading:state.heading,grounded:state.grounded,
   action:controller.animation(state,{},false),health:combat.playerHealth,rivalHealth:combat.enemyHealth,
   hunt:JSON.parse(hunt?.hud.dataset.hunt??'[null,"ready"]')[1],reviewRival:hunt?.hud.dataset.target?Object.fromEntries(hunt.hud.dataset.target.split(',').map((v,i)=>[i?'z':'x',Number(v)])):null,runes:Number(expedition?.hud.dataset.collected??0),camp:expedition?.camp.receipt()};
 };
 globalThis.rojOpeningFrame=(time)=>{
  captureTime=time;const frame=openingPose(time);expedition?.camp.preview(time);
  renderOpeningPose(frame);return frame;
 };
 globalThis.rojReview({seconds:1/60,render:true});
}else frame();
addEventListener('resize',()=>{
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);menuRendered=false;
});
