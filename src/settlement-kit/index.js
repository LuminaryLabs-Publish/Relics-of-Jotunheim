import {decideResident} from './population-kit.js';
import {mountTownCrowd} from './town-crowd-kit.js';
import * as T from 'three';
import {createResidentFactory} from './resident-kit.js';
import {campTransition,createCampPlan,RELICS} from './camp-plan.js';
import {buildingContact,createStructureKit} from './architecture-kit.js';
import {createRelicEffectKit} from './relic-effects-kit.js';
const KEY='roj-expedition-starter-relic-1';
const valid=v=>typeof v==='string'&&Object.hasOwn(RELICS,v);
export function mountSettlementKit({root,host,seed,sampleHeight,visible,routes=[],runeSites=[]}){
 const plan=createCampPlan(seed),fx=createRelicEffectKit(root);
 let saved={owned:[],active:null};try{
  const v=JSON.parse(localStorage.getItem(KEY)||'{}'),owned=Array.isArray(v.owned)?[...new Set(v.owned.filter(valid))]:[];
  saved={owned,active:owned.includes(v.active)?v.active:null};
 }catch{}
 let currentPlayer=null,time=0,displayKey='',current='arrival',talking=null,previousRelic=null,effects=0;
 const buildings=[],residents=[];
 const town=visible?mountTownCrowd({root,seed,count:250,leadCount:4,routes,obstacles:plan.sites,sampleHeight,runeSites}):null;
 if(visible){
  for(const spec of town?.buildings??plan.sites){
   const g=createStructureKit(spec);
   const heights=[-1,1].flatMap(i=>[-1,1].map(j=>sampleHeight(spec.x+i*spec.w*.5,spec.z+j*spec.d*.5)));
   g.position.set(spec.x,Math.max(...heights)-.05,spec.z);
   root.add(g);buildings.push(g);
  }
  const createResident=createResidentFactory();
  for(const [i,npc] of plan.residents.entries()){
   const actor=createResident(npc,i);
   root.add(actor.scene);residents.push({npc,actor,profile:town?.leads[i],mood:null,clock:0});
  }
 }
 const prompt=document.createElement('section');prompt.id='settlement';prompt.setAttribute('aria-label','Camp and relics');
 prompt.style.cssText='position:fixed;right:18px;bottom:18px;max-width:min(360px,calc(100vw - 36px));color:#f0efdc;background:#14232be9;border:1px solid #638c8c;border-radius:6px;padding:11px;font:14px/1.45 system-ui;z-index:4';
 host.append(prompt);
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(saved));}catch{}};
 function bind(id){
  if(!talking||!valid(id))return;
  const next=campTransition(plan.decision,current,'bind:'+id);
  if(next===current)return;
  saved.owned=[...new Set([...saved.owned,id])];saved.active=id;current=next;
  talking=null;save();displayKey='';
 }
 function display(near,who){
  const active=saved.active?RELICS[saved.active]:null;
  const voice=town?.voice(),other=town?.near(currentPlayer??{x:0,z:0});
  const k=JSON.stringify([near?.id,talking?.id,saved.active,current,who,voice?.id,other?.id]);
  prompt.dataset.state=current;prompt.dataset.near=near?.id??'';prompt.dataset.active=saved.active??'';
  prompt.dataset.owned=JSON.stringify(saved.owned);prompt.dataset.effect=fx.active()??'';prompt.dataset.casts=String(effects);
  const townStatus=town?.report();
  prompt.dataset.residents=String(residents.length+(townStatus?.count??0));prompt.dataset.houses=String(buildings.length);
  if(townStatus)prompt.dataset.town=JSON.stringify({...townStatus,animated:townStatus.animated+residents.length,leadReactions:residents.map(r=>({id:r.npc.id,action:r.mood?.action}))});
  if(k===displayKey)return;
  displayKey=k;prompt.replaceChildren();
  prompt.hidden=!talking&&!near&&!active&&!who&&!voice&&!other;
  if(talking){
   const title=document.createElement('strong');title.textContent=talking.name;prompt.append(title);
   const hint=document.createElement('p');hint.textContent=talking.hint;prompt.append(hint);
   let i=0;for(const [id,spec] of Object.entries(RELICS)){
    const button=document.createElement('button');button.type='button';button.dataset.relic=id;button.textContent=(++i)+'. '+spec.name;
    button.title=spec.description;button.style.cssText='background:#304948;color:#fff;border:1px solid #7baba9;border-radius:4px;margin:2px;padding:5px 7px';
    button.onclick=()=>bind(id);prompt.append(button);
   }
  }else if(voice){prompt.textContent=voice.name+' · '+voice.role+' — '+voice.voice.greeting+' '+voice.voice.advice;
  }else if(near){
   const button=document.createElement('button');button.type='button';button.textContent='Speak to '+near.name+' · E';
   button.style.cssText='background:#304948;color:#fff;border:1px solid #7baba9;border-radius:4px;padding:5px 8px';
   button.onclick=()=>talk(near);prompt.append(button);
   if(active)prompt.append('  |  G · '+active.name);
  }
  else if(other)prompt.textContent='E · Speak to '+other.name+' · '+other.role+(active?'  |  G · '+active.name:'');
  else if(active)prompt.textContent=active.name+' bound · G to cast';
  else if(who)prompt.textContent='Hearthward Camp · Meet the residents or take the road north.';
 }
 function talk(npc){
  current=campTransition(plan.decision,current,'leave');
  current=campTransition(plan.decision,current==='arrival'?current:'arrival','talk:'+npc.id);
  talking=npc;displayKey='';
 }
 function update(s,dt,pressed){
  currentPlayer=s;time+=dt;fx.tick(dt);
  let near=null,best=2.85;
  for(const [i,entry] of residents.entries()){
   const {npc,actor,profile}=entry;
   const moving=i===3;const bob=moving?.60*Math.sin(time*.78):0;
   const x=npc.x+bob,z=npc.z+(moving?.49*Math.sin(time*.78):0),heading=moving?(Math.cos(time*.78)>=0?-2.26:.87):Math.atan2(-(s.x-x),-(s.z-z));
   const d=Math.hypot(s.x-x,s.z-z);
   actor.scene.position.set(x,sampleHeight(x,z),z);actor.scene.rotation.y=heading;actor.scene.visible=d<54;
   const action=profile?decideResident(profile,{time,distance:d,approachSpeed:Math.hypot(s.vx||0,s.vz||0),magic:fx.active(),interacting:talking?.id===npc.id},entry.mood):null;
   if(action!==entry.mood?.action)entry.mood={action,changedAt:time};
   if(actor.scene.visible)actor.update({dt,state:{x,y:actor.scene.position.y,z,heading,grounded:true,vx:moving?.47*Math.cos(time*.78):0,vz:moving?.38*Math.cos(time*.78):0},action:moving?'walk':action==='recoil'?'block':i===1&&action==='work'?'block':'idle'});
   if(d<best){near=npc;best=d;}
  }
  if(talking&&talking.id!==near?.id){current=campTransition(plan.decision,current,'leave');talking=null;}
  if(near&&pressed.has('e')){
   pressed.delete('e');talk(near);
  }
  if(talking)for(const [i,id] of Object.keys(RELICS).entries())if(pressed.delete(String(i+1)))bind(id);
  const cast=saved.active&&pressed.has('g')?RELICS[saved.active].shape:null;
  const townTalk=!!(!near&&pressed.has('e')&&town?.near(s));
  if(townTalk)pressed.delete('e');
  town?.update(s,dt,{cast,e:townTalk});
  if(saved.active&&pressed.has('g')){
   if(current==='bound:'+saved.active)current=campTransition(plan.decision,current,'cast');
   previousRelic=saved.active;fx.cast(RELICS[saved.active],s);effects++;
  }
  display(near,visible&&Math.hypot(s.x,s.z)<14);
 }
 return {update,preview:(elapsed)=>{time=elapsed;update({x:0,y:sampleHeight(0,0),z:0},0,new Set());},plan,active:()=>saved.active,receipt:()=>({state:current,owned:saved.owned,active:saved.active,effects,previousRelic}),
  meshObjects:buildings,town:town?.spec,constrain:visible?((position,velocity,previous)=>buildingContact(town?.buildings??plan.sites,position,velocity,previous)):undefined};
}
