import {cueOwner} from "./context-priority.mjs";
// Presentation only: existing interaction, combat, navigation and save code own all state.
const search=new URLSearchParams(location.search);
const enabled=search.get('hud')!=='legacy';
const state={camp:null,expedition:null,pointerGesture:null};
let shell,dialog,prompt,trail,control,message,menuTrigger,nonce,last='',huntList,trialList;
const diamond='<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path class="rui-stone" d="M16 2 29 12 25 24 16 30 7 24 3 12Z"/><path class="rui-inscription" d="m16 7 7 7-7 10-7-10Zm0 0v17m-7-10h14"/></svg>';
const root=()=>document.querySelector('#app');
const existingCreator=()=>document.querySelector('#character-creator');
const tokens={waylight:'wayfinder',hearthseal:'hearth',stormglass:'antler',mask:'mask',oath:'oath'};
function token(kind){
 const name=tokens[kind]??'wayfinder', image=document.createElement('img');
 image.alt='';image.setAttribute('aria-hidden','true');image.width=32;image.height=32;
 image.src=new URL('./tokens/'+(name==='antler'?'mask':name)+'.png',import.meta.url).href;
 image.addEventListener('error',()=>{const fallback=document.createElement('span');fallback.setAttribute('aria-hidden','true');fallback.innerHTML=diamond;image.replaceWith(fallback);},{once:true});
 return image;
}
function action(label,kind,call){const a=document.createElement('button');a.type='button';a.className='rui-action';a.dataset.kind=kind;const lbl=document.createElement('span');lbl.textContent=label;a.append(token(kind),lbl);a.onclick=call;return a;}
function pulse(key,hold=0){
 window.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}));
 if(hold)setTimeout(()=>window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true})),hold);
 else window.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}));
}
function setup(){
 if(shell||!root())return;
 shell=document.createElement('aside');shell.id='rui';shell.setAttribute('aria-label','Expedition controls');
 dialog=document.createElement('dialog');dialog.className='rui-panel';dialog.id='rui-menu';dialog.setAttribute('aria-label','Expedition menu');
 const h=document.createElement('h2');h.textContent='Expedition';
 const d=document.createElement('p');d.className='rui-kicker';d.textContent='Relics of Jotunheim';
 const list=document.createElement('div');list.className='rui-list';
 const resume=action('Return to the trail','waylight',()=>dialog.close());
 const creator=action('Character Creator','mask',()=>{dialog.close();queueMicrotask(()=>existingCreator()?.click());});
 const map=action('Choose a region','waylight',()=>{dialog.querySelector('.rui-regions').hidden=false;dialog.querySelector('select')?.focus();});
 const regions=document.createElement('div');regions.className='rui-regions';regions.hidden=true;
 const regionLabel=document.createElement('label');regionLabel.textContent='Expedition region';
 const select=document.createElement('select');select.id='rui-region';regionLabel.htmlFor=select.id;
 select.addEventListener('change',()=>{const v=document.querySelector('[data-context-expedition] select');if(v){v.value=select.value;v.dispatchEvent(new Event('change',{bubbles:true}));}});
 regions.append(regionLabel,select);
 const guide=action('Toggle route guidance · H','hearthseal',()=>{dialog.close();pulse('h');});
 const hunt=action('Local trials · at camp','oath',()=>{
  const native=document.querySelector('#roj-hunt select');
  if(!native)return;
  huntList.hidden=true;trialList.hidden=false;trialList.replaceChildren();
  const back=action('Back to expedition','waylight',()=>{trialList.hidden=true;huntList.hidden=false;hunt.focus();});
  const title=document.createElement('h3');title.className='rui-kicker';title.textContent='Local Trials · Choose a rival';
  trialList.append(back,title);
  const modelLink=document.querySelector('#roj-hunt a');
  if(modelLink){
   const gallery=document.createElement('a');gallery.href=modelLink.href;gallery.className='rui-action rui-gallery';
   const label=document.createElement('span');label.textContent='Inspect all rival models';
   gallery.append(token('mask'),label);trialList.append(gallery);
  }
  for(const [i,o] of [...native.options].entries()){
   const button=action(o.label,['oath','hearthseal','stormglass','waylight'][i%4],()=>{
    native.value=o.value;native.dispatchEvent(new Event('change',{bubbles:true}));
    const challenge=document.querySelector('#roj-hunt button');
    if(!challenge||challenge.disabled)return;
    dialog.close();challenge.click();
   });
   button.classList.add('rui-rival');trialList.append(button);
  }
  back.focus();
 });
 const help=document.createElement('p');help.className='rui-keys';help.textContent='WASD to move · Right-drag or click to look · E to interact';
 huntList=list;trialList=document.createElement('div');trialList.className='rui-list rui-trials';trialList.hidden=true;
 list.append(resume,creator,map,regions,guide,hunt);dialog.append(d,h,list,trialList,help);
 dialog.addEventListener('close',()=>{regions.hidden=true;trialList.hidden=true;huntList.hidden=false;menuTrigger.focus();});
 dialog.addEventListener('keydown',ev=>{if(!['Escape','Tab','Enter',' '].includes(ev.key)&&ev.target.tagName!=='SELECT')ev.stopPropagation();});
 menuTrigger=action('Menu','oath',()=>{
   document.exitPointerLock?.();const v=document.querySelector('[data-context-expedition] select');
   select.replaceChildren(...(v?[...v.options].map(o=>new Option(o.text,o.value,o.defaultSelected,o.selected)):[]));
   map.hidden=!v;guide.hidden=!v;
   hunt.hidden=!document.querySelector('#roj-hunt')||!state.expedition?.atCamp||['trail','duel','secured'].includes(document.querySelector('#roj-hunt')?.dataset.r30Trip);
   dialog.showModal();
 });
 menuTrigger.classList.add('rui-menu-button');
 prompt=action('Interact','waylight',()=>{
   const t=state.expedition,c=state.camp;
   if(last==='rune') pulse(t?.runeAction?.startsWith('G')?'g':'e',t?.mode==='attune'?940:0);
   else if(last==='npc'){const b=c?.element?.querySelector('button');if(b)b.click();else pulse('e');}
 });
 prompt.id='rui-context';prompt.hidden=true;
 trail=document.createElement('div');trail.id='rui-trail';trail.className='rui-pill';trail.setAttribute('role','status');trail.hidden=true;
 message=document.createElement('div');message.className='rui-pill';message.id='rui-message';message.setAttribute('role','status');message.hidden=true;
 shell.append(menuTrigger,prompt,trail,message,dialog);root().append(shell);
 window.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'&&document.body.dataset.contextTrialsOpen==='yes')delete document.body.dataset.contextTrialsOpen;
  if(dialog.open&&ev.target===document.body&&!['Escape','Tab'].includes(ev.key))ev.stopImmediatePropagation();
 },true);
}
const ticks=()=>performance.now();
let previousPhase='idle',previousHunt='idle',noticeKind='';
export function campContext(element,named,ambient,dialogue){
 if(!enabled)return;if(dialogue&&!state.camp?.dialogue&&document.pointerLockElement)document.exitPointerLock?.();state.camp={element,named,ambient,dialogue};
 element.dataset.contextCamp=dialogue??(ambient?'ambient':'prompt');
}
export function expeditionContext(element,v){if(enabled)state.expedition={element,...v};}
export function contextualFrame(project,arena,onStopped){
 if(!enabled)return;
 setup();if(!shell)return;
 document.body.dataset.contextUi=arena?'arena':'expedition';
 const c=state.camp,t=state.expedition;
 const title=document.querySelector('#main-menu:not([hidden]),#roj-boot-title:not([hidden])');
 const character=document.querySelector('#character-menu[open]');
 shell.hidden=!!title||!!character;
 if(shell.hidden){if(dialog.open)dialog.close();return;}
 if(!t?.atCamp)delete document.body.dataset.contextTrialsOpen;
 if(!arena&&t&&t.phase!==previousPhase){
  const phrase=t.phase==='outbound'?'East trail · Storm’s Latch':t.phase==='return'?'Latch bound · H to find the east trail back':t.phase==='complete'?'Outing complete · Rune saved':'';
  if(phrase){noticeKind=t.phase;message.textContent=phrase;message.hidden=false;nonce=ticks()+4200;}
  previousPhase=t.phase;
 }
 if(nonce&&ticks()>nonce){message.hidden=true;nonce=0;}
 if(c?.element&&c.dialogue){
  const target=(c.named||c.ambient), gaze=target?project(target):null;
  if(gaze)c.element.dataset.contextSide=gaze.x<innerWidth*.5?'right':'left';
  else delete c.element.dataset.contextSide;
 }
 const explicitReturn=!arena&&t?.phase==='return'&&t?.explicitGuidance===true;
 const runeMayTakeContext=(explicitReturn||t?.highlandLine)&&c?.dialogue==='ambient-talk'&&t?.nearRune;
 const context=arena||(c?.dialogue&&!runeMayTakeContext)||dialog.open?null:t?.nearRune?
   {kind:'rune',data:t.nearRune,label:t.mode==='attune'?(t.warm?'Hold E · bind warm rune':'Hold E · attune rune'):t.runeAction??'E · claim rune'}:
   c?.named?{kind:'npc',data:c.named,label:'E · Speak to '+c.named.name}:c?.ambient?{kind:'npc',data:c.ambient,label:'E · Speak to '+c.ambient.name}:null;
 const at=context&&project(context.data);
 const h=document.querySelector('#roj-hunt'),stage=h?.dataset.r30Trip;
 let status='';try{status=JSON.parse(h?.dataset.hunt??'[]')[1];}catch{}
 const active=!arena&&(status==='active'||status==='defeat'||status==='victory'&&stage!=='complete'&&stage!=='secured');
 if(previousHunt==='secured'&&stage==='complete'){noticeKind='hunt';message.textContent='Hunt complete · Trophy saved in Hearthward';nonce=ticks()+4300;}
 previousHunt=stage;
 const owner=cueOwner({menu:dialog.open,dialogue:c?.dialogue,hunt:active,context:!!at,relicRoute:!arena&&t?.guidance,huntRoute:!arena&&['trail','secured'].includes(stage),notice:!!nonce,explicitReturn,returnNotice:noticeKind==='return',objective:!arena&&!!t?.highlandLine});
 shell.dataset.cue=owner;
 if(owner==='context'){
  prompt.hidden=false;const kind=context.kind==='rune'?'hearthseal':'waylight'; if(prompt.dataset.kind!==kind){prompt.dataset.kind=kind;prompt.firstChild.replaceWith(token(kind));}
  prompt.style.setProperty('--rx',at.x+'px');prompt.style.setProperty('--ry',at.y+'px');
  if(prompt.lastChild.textContent!==context.label)prompt.lastChild.textContent=context.label;
  last=context.kind;
 }else{prompt.hidden=true;last='';}
 const line=owner==='objective'?t.highlandLine:owner==='relicRoute'?t.guidance:(owner==='hunt'||owner==='huntRoute')?h?.dataset.r31Line:'';
 trail.hidden=!line;if(line&&trail.textContent!==line)trail.textContent=line;
 message.hidden=owner!=='notice';
}
export function travelToRegion(id){
 const select=document.querySelector('[data-context-expedition] select');
 const option=select&&[...select.options].find(o=>o.dataset.regionId===id);
 if(!option)return false;
 select.value=option.value;
 select.dispatchEvent(new Event('change',{bubbles:true}));
 return true;
}
export function styleButton(button){
 if(!enabled)return;
 button.prepend(token(button.dataset.relic));button.dataset.contextButton='1';
}
