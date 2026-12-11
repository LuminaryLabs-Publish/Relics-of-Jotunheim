import {makeR16EnvironmentVariant} from './r16-environment-variants.js';
import * as T from 'three';
import {getEnemiesForRegion,resolveEnemyRecipe} from './r13-enemy-catalog.js';
import {createR13EnemyModel} from './r13-enemy-model.js';
import {startEncounter,stepEncounter,attackKind} from './gameplay/r13-encounter-rules.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function safe(data){
 return data&&!data.wet&&!data.bridge&&Number.isFinite(data.height);
}
export function findTrialSpawn(at,s,heading,fixed){
 const base=at(s.x,s.z);if(!safe(base))return null;
 for(const r of [6.5,5,3.7])for(const phi of [0,-.64,.64,-1.18,1.18,Math.PI]){
  const a=heading+phi,x=s.x-Math.sin(a)*r,z=s.z-Math.cos(a)*r,final=at(x,z);
  if(!safe(final)||Math.abs(base.height-final.height)>1.75)continue;
  if(Math.max(Math.abs(x-fixed.x),Math.abs(z-fixed.z))>20)continue;
  if([.25,.5,.75].every(t=>safe(at(s.x+(x-s.x)*t,s.z+(z-s.z)*t))))return {x,z};
 }
 return null;
}
export function createR13Hunt({scene,host,expedition,chapter,seed=90121,variantSeed,capture=false}){
 const profiles=getEnemiesForRegion(chapter),root=new T.Group();root.name='R13 Trials';scene.add(root);
 const key='roj-r13-hunts-v1',dataId=String(chapter);
 let save={};try{save=JSON.parse(localStorage.getItem(key)||'{}')??{};}catch{}
 if(typeof save!=='object'||Array.isArray(save))save={};
 const cleared=new Set((Array.isArray(save[dataId])?save[dataId]:[]).filter(id=>profiles.some(x=>x.id===id)));
 const combo={index:Math.min(cleared.size,profiles.length-1),sim:0};
 const hud=document.createElement('section');hud.id='roj-hunt';hud.setAttribute('aria-label','Local monster trials');hud.style.cssText='position:fixed;bottom:16px;left:16px;z-index:6;width:min(340px,calc(100vw - 32px));color:#f5efdc;background:#0d1b22f2;border:1px solid #759995;border-radius:8px;padding:11px 13px;font:13px/1.5 system-ui;box-sizing:border-box';
 const heading=document.createElement('strong');heading.textContent='Hunts · '+profiles.length+' local rivals';
 const text=document.createElement('div');text.setAttribute('aria-live','polite');
 const controls=document.createElement('div');controls.style.cssText='display:flex;gap:6px;margin-top:6px;align-items:center';
 const select=document.createElement('select');select.setAttribute('aria-label','Choose a rival');select.style.cssText='min-width:0;flex:1;padding:4px;background:#213e48;color:#fff;border:1px solid #87a5a4;border-radius:4px';
 for(const [i,p] of profiles.entries())select.add(new Option(p.name,String(i)));select.value=String(combo.index);
 select.addEventListener('change',()=>{combo.index=+select.value;refresh();});
 const action=document.createElement('button');action.type='button';action.textContent='Challenge · J';action.style.cssText=select.style.cssText+';flex:none';action.onclick=()=>queued=true;
 controls.append(select,action);const link=document.createElement('a');link.href=new URL('enemy-foundry.html',location.href);link.textContent='Inspect all rival models';link.style.color='#a4dfda';hud.append(heading,text,controls,link);if(!capture)host.append(hud);
 const sigil=new T.Mesh(new T.RingGeometry(.93,1,48),new T.MeshBasicMaterial({color:0xf7ad4d,side:T.DoubleSide,transparent:true,opacity:.65,depthWrite:false}));sigil.rotation.x=-Math.PI/2;sigil.visible=false;root.add(sigil);
 const bolt=new T.Mesh(new T.IcosahedronGeometry(.18,1),new T.MeshBasicMaterial({color:0x9fece7}));bolt.visible=false;root.add(bolt);
 const trophy=variantSeed?makeR16EnvironmentVariant('hunt-trophy',variantSeed,{lod:0}):new T.Mesh(new T.OctahedronGeometry(.28),new T.MeshStandardMaterial({color:0xe7bb6b,metalness:.55,roughness:.36,emissive:0x6a3d00,emissiveIntensity:.7}));trophy.visible=false;root.add(trophy);
 let encounter=null,model=null,queued=false,note='',last='',revision=0,timeEnded=0,trophyClaimed=false;
 const world=expedition.worldStream,at=world.at;
 const camp=expedition.huntCamp??{x:0,z:0};
 function refresh(){
  const p=profiles[combo.index],e=encounter;
  const description=(p.description??p.role??'').trim();
  const msg=!e?(note||description)+' · '+cleared.size+'/'+profiles.length+' trophies · J near camp':
     e.result==='active'?e.profile.name+' '+e.hp+'/'+e.profile.tactics.health+' · Health '+e.playerHP+
      (e.phase==='windup'?' · '+(e.profile.tactics.telegraph??attackKind(e.profile.tactics.mode))+'!':e.phase==='recovery'?' · Opening!':e.lastEvent?' · '+e.lastEvent:''):
     e.result==='victory'?(trophyClaimed?'Trophy secured · J for another hunt':'Rival down · E at the trophy'):
     e.result==='defeat'?'Trial lost · R to regroup':'Trial abandoned · Return to camp';
  if(last!==msg){text.textContent=msg;last=msg;}
  if(model?.group.userData.model.art)hud.dataset.art=model.group.userData.model.art;else delete hud.dataset.art;
  if(e)hud.dataset.target=e.x.toFixed(2)+','+e.z.toFixed(2);else delete hud.dataset.target;
  action.disabled=!!e&&(e.result==='active'||e.result==='defeat'||e.result==='victory'&&!trophyClaimed);
  select.disabled=!!e&&e.result==='active';
  const next=[e?.profile.id??'',e?.result??'ready',e?.phase??'',e?.hp??0,e?.playerHP??100,cleared.size,revision,trophyClaimed];
  const encoded=JSON.stringify(next);if(hud.dataset.hunt!==encoded)hud.dataset.hunt=encoded;
 }
 function clean(){if(model){root.remove(model.group);model.dispose?.();model=null;}sigil.visible=bolt.visible=trophy.visible=false;encounter=null;trophyClaimed=false;}
 function launch(s){
  if(+(distance(s,camp).toFixed(2))>11){note='Return to the camp clearing to start a trial';return;}
  const spawn=findTrialSpawn(at,s,s.heading,camp);
  if(!spawn){note='Move onto dry, open footing and challenge again';return;}
  clean();const base=profiles[combo.index],recipe=resolveEnemyRecipe(base.id,seed+chapter*109);
  model=createR13EnemyModel(recipe,{variantSeed});root.add(model.group);
  encounter=startEncounter(base,spawn,camp);model.group.position.set(spawn.x,at(spawn.x,spawn.z).height,spawn.z);
  revision++;note='';
 }
 function input(s,pressed){
  if(capture&&!pressed.has('j'))return;
  if(pressed.has('j')||queued){pressed.delete('j');queued=false;
   if(!encounter||encounter.result==='retreat'||trophyClaimed)launch(s);
  }
  if(encounter?.result==='victory'&&!trophyClaimed&&distance(s,encounter)<2.25&&pressed.has('e')){
   pressed.delete('e');trophyClaimed=true;cleared.add(encounter.profile.id);trophy.visible=false;
   save[dataId]=[...cleared];try{localStorage.setItem(key,JSON.stringify(save));}catch{}
   const index=profiles.findIndex(p=>!cleared.has(p.id));if(index>=0){combo.index=index;select.value=String(index);}
  }
  refresh();
 }
 function tick(s,control,dt,echo=false){
  combo.sim+=dt;
  if(!encounter)return;
  const e=encounter,kind=attackKind(e.profile.tactics.mode),before=e.result;
  const sample=at(e.x,e.z);
  stepEncounter(e,{x:s.x,z:s.z,blocking:control.blocking,strike:control.strike,echo,airborne:!s.grounded,
   dodging:(s.dodgeRemaining??0)>0,action:control.action,heightDelta:s.y-sample.height,
   facingX:-Math.sin(s.heading),facingZ:-Math.cos(s.heading)},dt,(sx,sz,x,z)=>{
    const a=at(sx,sz),n=at(x,z);return safe(n)&&Math.abs(n.height-a.height)<.35;
   });
  if(before!==e.result){timeEnded=combo.sim;if(e.result==='retreat'){root.remove(model.group);model.dispose?.();model=null;}}
  const y=at(e.x,e.z).height;
  if(model){model.group.position.set(e.x,y,e.z);model.group.rotation.y=Math.atan2(-e.direction.x,-e.direction.z);
   model.update?.({time:combo.sim,cadence:Math.max(.5,e.speed*.8),speed:e.speed,phase:e.phase,phaseProgress:e.duration?Math.min(1,e.time/e.duration):0,hit:e.stagger>0||e.result==='victory',dt});
   if(e.result==='victory'){const a=Math.min(Math.PI*.48,(combo.sim-timeEnded)*2.3);model.group.rotation.z=a;model.group.position.y=y-.28*Math.sin(a);}
  }
  sigil.visible=e.result==='active'&&e.phase==='windup';
  if(sigil.visible){
   const pulse=kind==='pulse',progress=Math.min(1,e.time/(e.duration||1)),x=pulse?e.x:e.aim.x,z=pulse?e.z:e.aim.z;
   sigil.position.set(x,at(x,z).height+.08,z);sigil.scale.setScalar(pulse?e.profile.tactics.maxRange:kind==='sweep'?1.9:1.07);
   sigil.material.opacity=.33+progress*.55;
   sigil.material.color.set(kind==='bolt'?0x79e0fa:pulse?0xe5aaef:0xffb267);
  }
  bolt.visible=!!e.projectile;
  if(bolt.visible){const p=e.projectile;bolt.position.set(p.x,at(p.x,p.z).height+1.00,p.z);}
  trophy.visible=e.result==='victory'&&!trophyClaimed;
  if(trophy.visible){trophy.position.set(e.x,y+.84+Math.sin(combo.sim*3)*.12,e.z);trophy.rotation.y=combo.sim*1.2;}
 }
 function reset(){clean();queued=false;note='';refresh();}
 refresh();
 return {input,tick,reset,active:()=>encounter?.result==='active',status:()=>encounter?.result==='defeat'?'defeat':'active',hud};
}
