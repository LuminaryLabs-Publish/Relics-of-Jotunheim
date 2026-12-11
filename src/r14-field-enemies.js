import {makeR16EnvironmentVariant} from './r16-environment-variants.js';
import {fittedEnemyGeometry} from './r14-fitted-mesh.js';
// Wild rivals are optional shoulder encounters. Shared R13 rules/rendering;
// stream residency, player motion, surveys and the camp trial are independent.
import * as T from 'three';
import {getEnemiesForRegion,resolveEnemyRecipe} from './r13-enemy-catalog.js';
import {createR13EnemyModel} from './r13-enemy-model.js';
import {startEncounter,stepEncounter,attackKind} from './gameplay/r13-encounter-rules.js';
import {createR14FieldPlanner,FIELD_LIMITS,r14FieldSideSafe,r14Dry} from './r14-spawn-planner.js';

const radial=(u,v)=>Math.hypot(u.x-v.x,u.z-v.z);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const inZone=(p,zones)=>zones.some(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.z)&&radial(p,q)<(q.radius??6));
export function createR14FieldEnemies({scene,host,expedition,chapter,seed=90121,variantSeed,capture=false,excluded=[]}){
 const world=expedition.worldStream,at=world.at,profiles=getEnemiesForRegion(chapter),byId=new Map(profiles.map(p=>[p.id,p]));
 const fixedZones=[{...(expedition.huntCamp??{x:0,z:0}),radius:22},...(expedition.fieldExclusions??[])].filter(Boolean);
 const extra=typeof excluded==='function'?excluded:()=>excluded;
 const zones=[...fixedZones,...(extra()??[])].filter(Boolean);
 const planner=createR14FieldPlanner({world,chapter,seed,profiles,excluded:zones,
  clear:(x,z)=>(expedition.travel?.(x,z)??1)>.66});
 const root=new T.Group();root.name='R14 / Wild rivals';scene.add(root);
 const telegraph=new T.Mesh(new T.RingGeometry(.8,1,32),new T.MeshBasicMaterial({
  transparent:true,opacity:.67,color:0xf3b97f,depthWrite:false,side:T.DoubleSide
 }));
 telegraph.rotation.x=-Math.PI/2;telegraph.visible=false;root.add(telegraph);
 const projectile=new T.Mesh(fittedEnemyGeometry('diamond','field.bolt').clone().scale(.10,.15,.10),new T.MeshBasicMaterial({color:0x91dfef}));
 projectile.visible=false;root.add(projectile);
 const prize=variantSeed?makeR16EnvironmentVariant('hunt-trophy',variantSeed,{lod:0}):new T.Mesh(fittedEnemyGeometry('diamond','field.trophy').clone().scale(.19,.25,.19),new T.MeshStandardMaterial({color:0xdbb572,metalness:.43,roughness:.52,emissive:0x72522b,emissiveIntensity:.45}));
 prize.visible=false;root.add(prize);
 const hud=host.ownerDocument.createElement('aside');hud.id='roj-field-enemies';hud.setAttribute('aria-label','Wild rival encounter');
 hud.style.cssText='position:fixed;bottom:16px;right:16px;z-index:5;max-width:min(280px,calc(100vw - 32px));padding:8px 11px;color:#f5f1e2;background:#152327e8;border:1px solid #778d85;border-radius:6px;font:13px/1.5 system-ui;pointer-events:none';
 hud.hidden=true;if(!capture)host.appendChild(hud);
 const storageKey='roj-r14-field-trophies:'+chapter+':'+seed,seen=new Map();
 try{
  const values=JSON.parse(globalThis.localStorage?.getItem(storageKey)??'[]');
  if(Array.isArray(values))for(const key of values.slice(-FIELD_LIMITS.seen))if(typeof key==='string')seen.set(key,true);
 }catch{}
 const settled=()=>{try{globalThis.localStorage?.setItem(storageKey,JSON.stringify([...seen.keys()].slice(-FIELD_LIMITS.seen)));}catch{}};
 const avoided=new Map();let distantZones=[];
 const protectedSpot=p=>inZone(p,zones)||inZone(p,distantZones);
 let actor=null,elapsed=0,lastSeek=-Infinity,lastZoneCheck=-Infinity,surface=null,surfacePos=null,hitNote='',noteUntil=0,lastHud='',lastStats='';
 const counters={appeared:0,despawned:0,started:0,escaped:0,defeated:0,won:0,claimed:0,peak:0};
 function clear(note=''){
  if(actor){actor.model.dispose();counters.despawned++;}
  actor=null;telegraph.visible=projectile.visible=prize.visible=false;
  if(note){hitNote=note;noteUntil=elapsed+4.2;}
 }
 function suppress(key,seconds){
  avoided.delete(key);avoided.set(key,elapsed+seconds);
  while(avoided.size>40)avoided.delete(avoided.keys().next().value);
 }
 function select(s){
  if(actor)return;
  if(elapsed-lastSeek<.5)return;
  lastSeek=elapsed;
  const site=at(s.x,s.z);
  if(site.region==='authored'||(site.edge??1)<.70||!r14Dry(site)||protectedSpot(s))return;
  const point=planner.near(s.x,s.z).find(p=>!protectedSpot(p)&&!seen.has(p.key)&&(avoided.get(p.key)??-1)<elapsed);
  if(!point)return;
  const profile=byId.get(point.profileId),recipe=resolveEnemyRecipe(profile.id,point.seed);
  const model=createR13EnemyModel(recipe,{variantSeed});root.add(model.group);
  model.group.position.set(point.x,point.y,point.z);
  model.group.rotation.y=Math.atan2(point.x-point.trailX,point.z-point.trailZ);
  actor={point,profile,model,e:null,exploredAt:elapsed,wonAt:0};
  counters.appeared++;counters.peak=Math.max(counters.peak,1);
 }
 function stats(){
  const a=actor,e=a?.e;
  return {slot:a?.point.key??null,profile:a?.profile.id??null,
   phase:e?.result==='victory'?'victory':e?.phase??(a?'watching':'quiet'),
   hp:e?.hp??null,playerHP:e?.playerHP??100,
   position:a?{x:+(e?.x??a.point.x).toFixed(3),z:+(e?.z??a.point.z).toFixed(3)}:null,
   live:a?1:0,limit:FIELD_LIMITS.live,stored:seen.size,...counters,...planner.stats()};
 }
 function refresh(){
  const a=actor,e=a?.e,g=a?.profile;
  let line='';
  if(noteUntil>elapsed)line=hitNote;
  else if(e?.result==='victory')line=g.name+' down · E at the trophy';
  else if(e)line=g.name+' '+e.hp+'/'+g.tactics.health+' · Health '+e.playerHP+
   (e.phase==='windup'?' · '+(g.tactics.telegraph??'Windup')+'!':e.phase==='recovery'?' · Opening!':e.lastEvent?' · '+e.lastEvent:'');
  else if(a)line=g.name+' off the trail · Stay on the marked path to pass';
  if(lastHud!==line){hud.hidden=!line;hud.textContent=line;lastHud=line;}
  const encoded=JSON.stringify(stats());if(encoded!==lastStats){hud.dataset.field=encoded;lastStats=encoded;}
 }
 function siteFor(s){
  if(!surfacePos||radial(s,surfacePos)>.36){surfacePos={x:s.x,z:s.z};surface=at(s.x,s.z);}
  return surface;
 }
 function canFight(s){
  const p=siteFor(s);
  return r14FieldSideSafe(p)&&!protectedSpot(s);
 }
 function tick(s,control={},rawDt=1/60,echo=false,blocked=false){
  const dt=clamp(Number(rawDt)||0,0,.05);elapsed+=dt;
  if(elapsed-lastZoneCheck>.4){
   if(typeof excluded==='function')zones.splice(fixedZones.length,zones.length-fixedZones.length,...(extra()??[]).filter(Boolean));
   const near=world.waystationsNear?.(s.z,FIELD_LIMITS.cull+10)??[];
   distantZones=Array.isArray(near)?near.map(p=>({...p,radius:p.radius??7})):[];
   lastZoneCheck=elapsed;
  }
  if(blocked){clear();refresh();return;}
  if(!actor)select(s);
  if(!actor){refresh();return;}
  const a=actor,p=a.point,d=radial(s,p);
  // A field challenge can never block the marked road, protected objects or
  // bridge. Clearing on return to the path also discards hostile projectiles.
  if(d>FIELD_LIMITS.cull||protectedSpot(s)){
   if(a.e?.result==='active'){suppress(p.key,11);counters.escaped++;}
   clear();refresh();return;
  }
  const tangential=canFight(s);
  if(a.e?.result==='active'&&(!tangential||d>FIELD_LIMITS.leash)){
   suppress(p.key,14);counters.escaped++;clear('Back on safe footing · Rival disengaged');refresh();return;
  }
  if(!a.e&&d<=FIELD_LIMITS.wake&&tangential){
   a.e=startEncounter(a.profile,p,p);counters.started++;noteUntil=0;
  }
  const e=a.e;
  if(e?.result==='active'){
   const oldResult=e.result;
   const localGround=at(e.x,e.z);
   stepEncounter(e,{x:s.x,z:s.z,blocking:control.blocking,strike:control.strike,echo,airborne:s.grounded===false,
    dodging:(s.dodgeRemaining??0)>0,action:control.action,heightDelta:(s.y??localGround.height)-localGround.height,
    facingX:-Math.sin(s.heading??0),facingZ:-Math.cos(s.heading??0)},dt,(x,z,nx,nz)=>{
     const b=at(nx,nz);return r14FieldSideSafe(b)&&!protectedSpot({x:nx,z:nz})&&Math.abs(b.height-at(x,z).height)<.4;
    });
   if(e.result==='defeat'){
    suppress(p.key,36);counters.defeated++;clear('Rival bested you · Return to the marked path');refresh();return;
   }
   if(e.result==='retreat'){
    suppress(p.key,14);counters.escaped++;clear('Rival disengaged');refresh();return;
   }
   if(e.result==='victory'&&oldResult!==e.result){a.wonAt=elapsed;counters.won++;}
  }
  if(e){
   const y=at(e.x,e.z).height,g=a.model.group;
   g.position.set(e.x,y,e.z);g.rotation.y=Math.atan2(-e.direction.x,-e.direction.z);
   if(e.result==='victory'){
    const fall=Math.min(1.42,(elapsed-a.wonAt)*2.2);g.rotation.z=fall;g.position.y=y-.26*Math.sin(fall);
   }
   const kind=attackKind(a.profile.tactics.mode);
   const phaseProgress=e.duration?clamp(e.time/e.duration,0,1):0;
   telegraph.visible=e.result==='active'&&e.phase==='windup';
   if(telegraph.visible){
    const aim=kind==='pulse'?e:e.aim??e;
    telegraph.position.set(aim.x,at(aim.x,aim.z).height+.072,aim.z);
    telegraph.scale.setScalar(kind==='pulse'?Math.min(2.7,a.profile.tactics.maxRange):kind==='sweep'?1.41:.87);
    telegraph.material.opacity=.28+.43*phaseProgress;
    telegraph.material.color.set(kind==='bolt'?0x9face8:kind==='pulse'?0xd8a7e9:0xf3b97f);
   }
   projectile.visible=e.result==='active'&&!!e.projectile;
   if(projectile.visible)projectile.position.set(e.projectile.x,at(e.projectile.x,e.projectile.z).height+1,e.projectile.z);
   prize.visible=e.result==='victory';
   if(prize.visible){prize.position.set(e.x,y+.78+Math.sin(elapsed*3.5)*.11,e.z);prize.rotation.y=elapsed*1.42;}
   a.model.update({time:elapsed,dt,speed:e.speed,cadence:Math.max(.5,e.speed*.8),phase:e.phase,phaseProgress,hit:e.stagger>0});
  }else a.model.update({time:elapsed,dt,phase:'watch'});
  refresh();
 }
 function input(s,pressed){
  const a=actor,e=a?.e;
  if(e?.result!=='victory'||!pressed.has('e')||radial(s,e)>2.15||protectedSpot(s))return false;
  pressed.delete('e');seen.set(a.point.key,true);
  while(seen.size>FIELD_LIMITS.seen)seen.delete(seen.keys().next().value);
  counters.claimed++;settled();clear('Wild trophy secured');refresh();return true;
 }
 function reset(){
  clear();avoided.clear();surface=null;surfacePos=null;lastSeek=-Infinity;lastZoneCheck=-Infinity;distantZones=[];hitNote='';noteUntil=0;refresh();
 }
 function dispose(){
  clear();for(const mesh of [telegraph,projectile,prize]){mesh.geometry.dispose();mesh.material.dispose();}
  root.removeFromParent();hud.remove();
 }
 refresh();
 return {tick,input,reset,dispose,stats,active:()=>actor?.e?.result==='active',status:()=>actor?.e?.result??'inactive',hud};
}
