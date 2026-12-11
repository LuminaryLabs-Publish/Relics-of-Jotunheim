import {relicTitleMarkup} from './wordmark-kit.js';
import {MENU_RELICS,mountMenuRelicViews} from './relic-token-kit.js';
const SHOTS=Object.freeze([
 {id:'frost-road',seconds:6,eyeA:[-1.1,4.4,10.3],eyeB:[.28,3,7.4],lookA:[.6,1.65,-9],lookB:[1.3,1.45,-9]},
 {id:'hearthward',seconds:7,eyeA:[-2.0,2.05,3.2],eyeB:[-.4,1.72,.7],lookA:[1.3,1.32,-3.2],lookB:[1.75,1.48,-6.85]},
 {id:'call-north',seconds:7,eyeA:[7.9,3.6,-18.8],eyeB:[9.8,4.6,-23.4],lookA:[13.8,3.2,-47],lookB:[18.2,5.2,-54]},
]);
export const OPENING_SECONDS=SHOTS.reduce((s,q)=>s+q.seconds,0);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
export function openingPose(time){
 let start=0,index=0;
 while(index<SHOTS.length-1&&time>=start+SHOTS[index].seconds)start+=SHOTS[index++].seconds;
 const shot=SHOTS[index],t=clamp((time-start)/shot.seconds),smooth=t*t*(3-2*t);
 // Only a brief intentional fade at a hard cut. Camera tracks themselves ease.
 const dip=Math.max(0,1-Math.min(t*shot.seconds,(1-t)*shot.seconds)/.38);
 return {id:shot.id,index,time,eye:mix(shot.eyeA,shot.eyeB,smooth),look:mix(shot.lookA,shot.lookB,smooth),fade:clamp(dip)};
}
export function mountOpeningMenu({host,onPlay,onPause,onCreator}){
 const tokenMarkup=MENU_RELICS.map(r=>{
  const tag=r.action==='arena-entry'?'a':'button',attr=tag==='a'?'href="./?arena=1"':'type="button"';
  return '<'+tag+' '+attr+' id="'+r.action+'" class="ro-relic-row"><span class="ro-relic-slot" data-relic-slot="'+r.id+'" aria-hidden="true"></span><span class="ro-action-label">'+r.label+'</span></'+tag+'>';
 }).join('');
 const layer=document.createElement('section');layer.id='main-menu';layer.setAttribute('aria-label','Relics of Jotunheim main menu');
 layer.innerHTML=`
 <style>
 #main-menu{position:fixed;inset:0;color:#f1efe4;z-index:10;background:linear-gradient(90deg,#080f13f5 0%,#10181ac9 41%,#111b2349 70%,#10151830 100%);font:16px system-ui}
 #main-menu[hidden],#opening-tools[hidden]{display:none!important}
 .ro-lockup{box-sizing:border-box;width:min(640px,93vw);height:100%;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;padding:clamp(18px,6vw,111px);padding-right:0}
 .ro-title{margin:0 0 clamp(12px,3vh,32px);line-height:1;width:clamp(225px,42vw,610px)}
 .ro-wordmark{display:block;width:100%;height:auto;filter:drop-shadow(0 2px 5px #090c10)}
 .ro-actions{display:flex;flex-direction:column;align-items:flex-start;gap:clamp(1px,.55vh,6px)}
 .ro-relic-row{display:grid;grid-template-columns:clamp(50px,10.6vh,77px) auto;align-items:center;column-gap:clamp(16px,2vw,31px);padding:0 6px 0 0;background:none;border:0;color:#eae7dc;text-decoration:none;cursor:pointer;text-align:left;min-height:46px;position:relative}
 .ro-relic-slot{width:100%;aspect-ratio:1;display:block}
 .ro-action-label{font:500 clamp(14px,1.75vw,24px)/1.15 Georgia,serif;letter-spacing:.024em;text-shadow:0 1px 3px #090c10;color:inherit}
 .ro-relic-row:hover,.ro-relic-row:focus-visible{color:#ffdea5}
 .ro-relic-row:focus-visible{outline:1px dashed #ead0a3;outline-offset:1px;border-radius:5px}
 #start-expedition{color:#f2d7a4}
 #opening-tools button{font:inherit;color:#f0eee2;background:#193030;border:1px solid #62857d;border-radius:5px;padding:9px 13px;cursor:pointer}
 #opening-tools button:hover{background:#304d45}
 @media(max-height:415px){.ro-title{width:clamp(200px,36vw,470px)}.ro-relic-row{grid-template-columns:46px auto;min-height:40px}}
 #opening-tools{position:fixed;inset:0;z-index:8;pointer-events:none;display:flex;align-items:end;justify-content:end;padding:22px;color:#d9e3df;font:14px system-ui;box-sizing:border-box}
 #opening-tools>button{pointer-events:auto;position:relative;z-index:1;}
 #opening-fade{position:absolute;inset:0;background:#05090a;pointer-events:none;opacity:0;}
 </style>
 <div class="ro-lockup">
  <h1 class="ro-title">${relicTitleMarkup()}</h1>
  <nav class="ro-actions" aria-label="Start menu">${tokenMarkup}</nav>
 </div>`;
 const tools=document.createElement('div');tools.id='opening-tools';tools.hidden=true;
 tools.innerHTML='<div id="opening-fade" aria-hidden="true"></div><button id="skip-opening" type="button">Skip opening · Esc</button>';
 host.append(layer,tools);
 let relicViews=null;try{relicViews=mountMenuRelicViews(layer);}catch{layer.dataset.relicFallback='labels';}
 let status='title',elapsed=0;
 function display(){layer.hidden=status!=='title';tools.hidden=status!=='opening';layer.dataset.mode=status;if(status==='title')relicViews?.refresh();}
 function begin(skip=false){
  if(skip){status='playing';display();onPlay();return;}
  status='opening';elapsed=0;display();onPause();
 }
 layer.querySelector('#start-expedition').onclick=()=>begin();
 layer.querySelector('#continue-expedition').onclick=()=>begin(true);
 layer.querySelector('#title-character').onclick=()=>onCreator();
 tools.querySelector('button').onclick=()=>begin(true);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&status==='opening'){e.preventDefault();begin(true);}});
 display();
 return {get state(){return status;},tick(dt){
  if(status==='playing')return null;
  if(status==='title')return openingPose(3.15);
  elapsed+=dt;if(elapsed>=OPENING_SECONDS){begin(true);return null;}
  const pose=openingPose(elapsed);
  tools.querySelector('#opening-fade').style.opacity=String(pose.fade*.88);
  return pose;
 }};
}
