import {createNorthernAscent} from './northern-ascent.mjs';
import {THREE as T,makeRelicKit,makePrismArtifact} from './relic-quest-kits.mjs';
import {heroRecipe,makeHero} from './relic-quest-hero.mjs';
import {newQuest,act} from './relic-quest-state.mjs';
import {createSerpentInterior} from './relic-quest-interior.mjs';
import {LANDING} from './coast-landing-r54.mjs';
import {eastTrailZ} from './east-coast-road-r53.mjs';
import {makeLongshipKit} from '../sea/factory.mjs';
import {makeCohesiveSerpent} from '../sea/cohesion-kit.mjs';

const dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const onPier=p=>p.grounded&&p.x>=LANDING.boardX-LANDING.boardReach&&p.x<=LANDING.endX-.65&&Math.abs(p.z-LANDING.z)<LANDING.half-.06;
const recordPoint=p=>({x:p.x,y:p.y,z:p.z});
const LOOKOUT=1929;
export function fitJourneyAnchors(at){
 // The entry is in Hearthward's common, the finale on the existing coastal-road shoulder.
 function choose(candidates){
  for(const p of candidates){const q=at(p.x,p.z);
   if(q.wet||!Number.isFinite(q.height))continue;
   const dif=Math.max(...[[-.8,0],[.8,0],[0,-.8],[0,.8]].map(([dx,dz])=>Math.abs(at(p.x+dx,p.z+dz).height-q.height)));
   if(dif<.55)return {...p,y:q.height};
  }throw new Error('No grounded Journey anchor');
 }
 const shrine=choose([{x:0,z:4.45},{x:-4.3,z:2.8},{x:4.5,z:3.0},{x:1.8,z:2.6}]);
 const final=choose([4.55,-4.55,3.55,-3.55,2.7,-2.7].map(side=>({x:LOOKOUT,z:eastTrailZ(LOOKOUT)+side})));
 const rubble=choose([{x:shrine.x+3.4,z:shrine.z-1.2},{x:shrine.x-3.0,z:shrine.z+1.6}]);
 const beam=choose([{x:final.x-4.5,z:final.z-1.0},{x:final.x+4.2,z:final.z-1.0}]);
 return {shrine,final,rubble,beam,board:{x:LANDING.boardX,y:LANDING.deckY,z:LANDING.z}};
}
function setMaterialShadows(root,on=false){
 root.traverse(o=>{if(o.isMesh){o.castShadow=on;o.receiveShadow=on;}});
}
export function mountUnifiedExpedition({scene,at,host,query,clearInput,getRecipe,getFacing,getSurfaceHero,review}){
 const seed=Number(query.get('seed')??90121)>>>0, state=newQuest(seed);
 const anchors=fitJourneyAnchors(at), layer=new T.Group();layer.name='Relic Expedition / surface';scene.add(layer);
 const ui=document.createElement('section');ui.id='relief-journey-hud';ui.setAttribute('aria-label','Relic expedition objective');
 ui.style.cssText='position:fixed;top:14px;left:50%;transform:translateX(-50%);width:min(570px,85vw);padding:10px 14px;z-index:9;background:#122029ed;color:#f5e3bc;border:1px solid #9e8866;border-radius:4px;pointer-events:none;font:14px/1.38 system-ui;box-sizing:border-box;';
 const title=document.createElement('strong'),detail=document.createElement('div'),message=document.createElement('div');
 message.setAttribute('role','status');message.style.color='#94d0c3';ui.append(title,detail,message);ui.hidden=true;host.append(ui);
 const label=(s,d)=>{title.textContent=s;detail.textContent=d;};
 const note=s=>{message.textContent=s||'';};
 function place(id,a,opt={}){
  const kit=makeRelicKit(id,seed,opt);kit.position.set(a.x,a.y,a.z);kit.rotation.y=a.yaw??0;setMaterialShadows(kit);layer.add(kit);return kit;
 }
 const shrine=place('shrine',{...anchors.shrine,yaw:Math.PI});
 const stone=makeRelicKit('stone',seed);stone.position.y=1.15;shrine.add(stone);
 const northernGate=new T.Group();northernGate.position.set(anchors.final.x,anchors.final.y,anchors.final.z);northernGate.name='Northern Ascent trailhead';layer.add(northernGate);
 const gateMark=new T.Mesh(new T.TorusGeometry(.68,.055,8,24),new T.MeshStandardMaterial({color:0xd0a665,emissive:0x755224,emissiveIntensity:.95}));
 gateMark.rotation.x=-Math.PI/2;gateMark.position.y=.13;northernGate.add(gateMark);
 const debris=new T.Group();debris.name='Shrine Stone trial · rubble';layer.add(debris);
 const ash=new T.MeshStandardMaterial({color:0x777069,roughness:.91});
 for(let i=0;i<6;i++){
 const a=new T.Mesh(new T.DodecahedronGeometry(.17+.029*i),ash);a.position.set((i%3-1)*.36,.16,Math.floor(i/3)*.34-.15);a.scale.y=.71;debris.add(a);
 }
 debris.position.set(anchors.rubble.x,anchors.rubble.y,anchors.rubble.z);
 const beam=new T.Mesh(new T.BoxGeometry(3.35,.27,.49),new T.MeshStandardMaterial({color:0x775744,roughness:.92}));
 beam.name='Enhanced Prism trial · fallen beam';beam.position.set(anchors.beam.x,anchors.beam.y+.22,anchors.beam.z);layer.add(beam);

 const lureRoot=new T.Group();lureRoot.name='World Serpent · beyond the existing pier';
 lureRoot.position.set(2049.6,-2.7,LANDING.z+9.6);lureRoot.rotation.y=-1.27;lureRoot.scale.setScalar(.125);
 let serpent=null,lastPose=-1;
 function wakeSerpent(){
  if(serpent)return;
  serpent=makeCohesiveSerpent({seed,axialSeed:seed});
  lureRoot.add(serpent.root);serpent.axial.pose({time:0,drive:.5,bend:.14,lod:'far'});
  serpent.pose(.37);serpent.finishFrame();setMaterialShadows(lureRoot);
 }
 layer.add(lureRoot);lureRoot.visible=false;
 const beacon=new T.Mesh(new T.TorusGeometry(.72,.033,8,30),new T.MeshStandardMaterial({color:0xeba851,emissive:0x916130,emissiveIntensity:.85}));
 beacon.rotation.x=-Math.PI/2;beacon.position.set(anchors.board.x,anchors.board.y+.05,anchors.board.z);layer.add(beacon);
 const wardenRoot=new T.Group();wardenRoot.name='Relic Shrine Wardens';layer.add(wardenRoot);
 const wardens=[[-2.4,-.5],[2.5,.55],[.56,3.75]].map(([dx,dz])=>{
  const w=new T.Group();w.position.set(anchors.shrine.x+dx,0,anchors.shrine.z+dz);
  const cloth=new T.MeshStandardMaterial({color:0x6f4031,roughness:.92}),trim=new T.MeshStandardMaterial({color:0xb0855b,metalness:.55,roughness:.54});
  const cap=new T.Mesh(new T.SphereGeometry(.19,12,10),trim);cap.position.y=1.38;
  const torso=new T.Mesh(new T.SphereGeometry(.26,12,10),cloth);torso.scale.y=2.05;torso.position.y=.84;
  const mark=new T.Mesh(new T.TorusGeometry(.34,.033,7,20),trim);mark.rotation.x=Math.PI/2;mark.position.y=.05;
  w.add(torso,cap,mark);wardenRoot.add(w);return w;
 });
 setMaterialShadows(wardenRoot);wardenRoot.visible=false;
 let stage='surface',enteredAt=null,returnedAt=null,interiorScene,interiorCamera,inside,hero,interiorRoot,wait=0,clock=0,wardensClose=0,interiorReceipt=null,ascent=null,switchInput=false,lastStrike=-10;
 let heroRig, sailCamera, vessel, sailingDistance=0, rudder=0, boardedHero;
 function escort(p,dt,held){
  wardens.forEach(w=>{
   if(dist(p,anchors.shrine)>10||!state.alert)return;
   const dx=p.x-w.position.x,dz=p.z-w.position.z,d=Math.hypot(dx,dz);
   if(d>1.10){const pace=dt*Math.min(d-.96,2.05);w.position.x+=dx/d*pace;w.position.z+=dz/d*pace;w.rotation.y=Math.atan2(dx,dz);}
   else if(clock>wait){wardensClose++;wait=clock+2.7; // lose the pursuit if you get out of the square.
    note('Shrine wardens are trying to take the Stone back. Get onto the East Coast road.');
   }
   w.position.y=at(w.position.x,w.position.z).height;
  });
 }
 function locateSurface(p){
  if(!state.stone&&dist(p,anchors.shrine)<2.2)return ['take','E · Take the Shrine Stone'];
  if(onPier(p)&&!state.prism)return ['board',state.stone?'E · Board the longship':'Take the Shrine Stone in Hearthward first'];
  if(dist(p,anchors.final)<3.1&&!state.won)return ['north',state.fang?'E · Enter the Northern Pass':'Return with the World Serpent Fang to take the Northern Pass'];
  if(dist(p,anchors.beam)<2.1&&!state.moved.beam)return ['beam','E · Lift the fallen beam'];
  if(dist(p,anchors.rubble)<1.75&&!state.moved.rubble&&state.stone)return ['rubble','E · Shift the rubble'];
  return [null,null];
 }
 function launch(p){
  enteredAt=recordPoint(p);switchInput=true;stage='sailing';sailingDistance=0;rudder=0;
  const rig=makeLongshipKit(seed);vessel=rig.root;
  vessel.name='Journey boat · original coast water';vessel.scale.setScalar(.34);
  setMaterialShadows(vessel);layer.add(vessel);
  rig.sail.scale.set(1,.56,.70);
  sailCamera=new T.PerspectiveCamera(53,innerWidth/innerHeight,.10,450);
  boardedHero=makeHero(query.get('hero')??'hearth-01',getRecipe()??heroRecipe(query.get('hero')??'hearth-01').recipe,1.47);
  setMaterialShadows(boardedHero.root);layer.add(boardedHero.root);
  note('Leave the pier and sail toward the Serpent. The current leads east.');
  label('Longship Landing · Approaching the World Serpent','W · Sail east   |   A / D · Steer');
 }
 function sail(dt,held){
  const f=Number(held.has('w')||held.has('arrowup')),b=Number(held.has('s')||held.has('arrowdown'));
  sailingDistance=T.MathUtils.clamp(sailingDistance+dt*(3.7*f-1.18*b),0,26.5);
  rudder=T.MathUtils.clamp(rudder+dt*(Number(held.has('d'))-Number(held.has('a')))*1.70,-2.3,2.3);
  const x=2027+sailingDistance,z=LANDING.z-3.65+sailingDistance*.39+rudder;
  const y=.2+Math.sin(clock*1.46)*.16+Math.sin(x*.4+clock)*.09;
  vessel.position.set(x,y,z);vessel.rotation.y=1.17+rudder*.06;vessel.rotation.z=Math.sin(clock*1.25)*.025;
  boardedHero.root.position.set(x-.85,y+.69,z-.18);boardedHero.root.rotation.y=1.16;
  sailCamera.position.set(x-10.6,y+5.6,z-6.9);sailCamera.lookAt(x+6.6,1.3,z+2.3);
  if(serpent&&clock-lastPose>.065){
   const open=.37+.62*T.MathUtils.smoothstep(sailingDistance,9,24);
   serpent.pose(open);serpent.finishFrame();lastPose=clock;
  }
  if(sailingDistance>=26.5){vessel.removeFromParent();vessel=null;boardedHero.dispose();boardedHero=null;enter();}
 }
 function enter(){
  if(!state.stone)return;
  switchInput=true;stage='interior';
  interiorScene=new T.Scene();interiorScene.background=new T.Color(0x241a29);
  interiorScene.fog=new T.Fog(0x241a29,16,56);interiorScene.add(new T.HemisphereLight(0xe3dfec,0x3c263a,2.0));
  const l=new T.DirectionalLight(0xb7d9e9,2.08);l.position.set(4,15,5);interiorScene.add(l);
  interiorCamera=new T.PerspectiveCamera(51,innerWidth/innerHeight,.05,120);
  interiorRoot=new T.Group();interiorScene.add(interiorRoot);
  const p0=heroRecipe(query.get('hero')??'hearth-01').recipe;
  hero=makeHero(query.get('hero')??'hearth-01',getRecipe()??p0,1.47);
  setMaterialShadows(hero.root);interiorScene.add(hero.root);
  inside=createSerpentInterior(T,{seed,stage:interiorRoot,player:hero.root,text:note,prompt:s=>detail.textContent=s,heading:s=>title.textContent=s,
   compact:review&&query.get('pace')==='compact',complete:exit,prism:()=>makeRelicKit('prism',seed)});
  note('The Serpent pulled the small craft into its throat. Find the Prism in the fourth chamber.');
 }
 function exit(){
  interiorReceipt=inside.snapshot();state.elapsed+=clock;
  act(state,'prism');act(state,'fang');
  returnedAt={...enteredAt}; // the original terrain actor remained paused at this position in memory.
  stage='surface';switchInput=true;hero.dispose();hero=null;
  const mats=new Set(),geos=new Set();
  interiorRoot.traverse(o=>{if(o.isMesh){geos.add(o.geometry);for(const m of [].concat(o.material))mats.add(m);}});
  for(const g of geos)g.dispose();for(const m of mats)m.dispose();
  inside=null;interiorScene=null;interiorRoot=null;
  note('Back at the same landing with the Prism and Fang. R · Imbue Fang. Follow the road inland to the Northern Pass.');
 }
 function endAscent(){ascent?.dispose();ascent=null;stage='surface';switchInput=true;note('Back at the coastal trailhead.');}
 function beginAscent(){
  const id=query.get('hero')??'hearth-01';
  const climber=makeHero(id,getRecipe()??heroRecipe(id).recipe,1.47);
  ascent=createNorthernAscent({seed,hero:climber,review,action:()=>{note(act(state,'final'));return state.won;},
    notice:prompt=>label(state.won?'Expedition complete':'Northern Ascent · Reach the Final Relic',prompt)});
  stage='northern-ascent';switchInput=true;note('Follow the cairns up the switchbacks. W/A/S/D moves; arrows or drag look around.');
 }
 window.addEventListener('mousemove',event=>{if(stage==='northern-ascent'&&(document.pointerLockElement||event.buttons))ascent?.aim(event.movementX);});
 function tick({p,keys,held,dt,live}){
  clock+=dt;ui.hidden=false;
  if(switchInput){clearInput();switchInput=false;}
  if(stage==='northern-ascent'){
   if(keys.delete('r'))note(act(state,'imbue'));
   ascent.tick(dt,held,keys,live,endAscent);return stage==='northern-ascent';
  }
  if(stage==='sailing'){
   sail(dt,held);return true;
  }
  if(stage==='interior'){
   for(const k of ['e','f','j',' '])if(keys.delete(k)){inside.key(k==='f'?'j':k);if(k==='f'||k==='j')lastStrike=clock;}
   if(stage!=='interior')return false;
   const x=Number(held.has('d')||held.has('arrowright'))-Number(held.has('a')||held.has('arrowleft')),z=Number(held.has('s')||held.has('arrowdown'))-Number(held.has('w')||held.has('arrowup'));
   if(live)hero.pose(dt,!!(x||z),clock-lastStrike);
   inside.tick(dt,x,z,interiorCamera);
   return stage==='interior';
  }
  const actual=getSurfaceHero();
  if(actual&&actual!==heroRig){
   heroRig=actual;actual.updateMatrixWorld(true);
   const normalized=new T.Box3().setFromObject(actual,true).getSize(new T.Vector3()).y;
   if(normalized>1&&!actual.userData.journeySized){actual.scale.multiplyScalar(2.205/normalized);actual.userData.journeySized=true;}
  }
  if(!p)return false;
  // Keep the world coordinates, terrain sampler, camera, navigation, and all existing physics authoritative.
  lureRoot.visible=p.x>1885;
  if(lureRoot.visible){wakeSerpent();lureRoot.position.y=-2.7+Math.sin(clock*.54)*.48;lureRoot.rotation.z=.025*Math.sin(clock*.43);}
  escort(p,dt,held);
  if(state.moved.rubble)debris.position.z=T.MathUtils.damp(debris.position.z,anchors.rubble.z+1.29,6,dt);
  if(state.moved.beam){
   beam.position.y=T.MathUtils.damp(beam.position.y,anchors.beam.y+1.8,5,dt);
   beam.rotation.z=T.MathUtils.damp(beam.rotation.z,.71,5,dt);
  }
  const [id,actionLabel]=locateSurface(p);
  if(keys.has('e')&&id){
   keys.delete('e');
   if(id==='beam'||id==='rubble')note(act(state,id));
   if(id==='take'){note(act(state,'shrine'));stone.visible=false;wardenRoot.visible=true;}
   if(id==='board'&&state.stone){launch(p);sail(0,held);return true;}
   if(id==='north'&&state.fang){beginAscent();return true;}
  }
  if(keys.has('r')&&state.stone){keys.delete('r');note(act(state,'imbue'));}
  const step=state.won?'Expedition complete':state.prism?'Carry the relics back inland to the Northern Pass':state.stone?'Follow East Coast signs to Longship Landing':'Find the Shrine Stone in Hearthward';
  label(step,[actionLabel,state.imbued?'Fang imbued':state.fang?'R · Imbue Fang':null,p.x>25&&!state.prism?Math.ceil(dist(p,anchors.board))+' m to landing':null].filter(Boolean).join('   |   '));
  return false;
 }
 function render(renderer){
  if(stage==='northern-ascent'&&ascent){ascent.render(renderer);return true;}
  if(stage==='sailing'&&sailCamera){
   const ar=innerWidth/innerHeight;if(ar!==sailCamera.aspect){sailCamera.aspect=ar;sailCamera.updateProjectionMatrix();}
   renderer.render(scene,sailCamera);return true;
  }
  if(stage!=='interior'||!interiorScene)return false;
  const ar=innerWidth/innerHeight;if(ar!==interiorCamera.aspect){interiorCamera.aspect=ar;interiorCamera.updateProjectionMatrix();}
  renderer.render(interiorScene,interiorCamera);return true;
 }
 return {tick,render,aimAt:(x,z)=>ascent?.look(x,z),snapshot:()=>({stage,anchors,sailingDistance,state:structuredClone(state),enteredAt,returnedAt,wardensClose,interior:inside?.snapshot()??interiorReceipt,actor:hero?.root.position.toArray()??null,northern:ascent?.snapshot()??null,totalSeconds:clock})};
}
