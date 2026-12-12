import {batchOpaqueStatics} from './static-pier-batch-r59.mjs';
// The eastern pier is a campaign surface. The lighthouse encounter remains
// the original R50 scene and is never brought into the town's world state.
export const LANDING=Object.freeze({startX:2010.24,rampEnd:2014.4,endX:2027.10,z:28.465115926030307,deckY:.88,half:1.35,boardX:2021.6,boardReach:2.55});
const L=LANDING, clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const smooth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
const blend=(a,b,t)=>a+(b-a)*t;
export const inPier=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=L.startX&&x<=L.endX&&Math.abs(z-L.z)<=L.half;
export function landingField(at,enabled){
 if(!enabled)return at;
 return (x,z)=>{
  const s=at(x,z);
  if(!inPier(x,z))return s;
  const height=blend(s.height,L.deckY,smooth((x-L.startX)/(L.rampEnd-L.startX)));
  return {...s,height,wet:false,bridge:true,r54Pier:true,pathDistance:Math.min(s.pathDistance??Infinity,Math.abs(z-L.z)),pathWidth:L.half};
 };
}
export function landingContact(at,baseShore,n,v,last){
 if(n.x<L.startX-.9||n.x>L.endX+1.1)return baseShore(at,n,v,last);
 if(inPier(n.x,n.z))return {position:n,velocity:v};
 // Rails are tangible, but walk-away on the dry ramp is never blocked.
 const prior=last&&inPier(last.x,last.z);
 if(prior&&last.x>=L.rampEnd&&n.x>=L.rampEnd-.2){
  const x=clamp(n.x,L.rampEnd-.22,L.endX-.08),z=clamp(n.z,L.z-L.half+.055,L.z+L.half-.055);
  return {position:{...n,x,z},velocity:{...v,x:x!==n.x?Math.min(0,v.x):v.x,z:z!==n.z?0:v.z}};
 }
 return baseShore(at,n,v,last);
}
export function canBoard(p,at){
 return !!(p?.grounded&&p.x>=L.boardX-L.boardReach&&p.x<=L.endX-.6&&Math.abs(p.z-L.z)<L.half-.06&&at(p.x,p.z).r54Pier);
}
export function makeLandingModel(at,T){
 const {Group,Box,Plane,Mesh,Standard,Basic,CanvasTexture}=T, root=new Group();root.name='R54 East Coast landing';
 const wood=[0x6a4933,0x72513a,0x775638,0x654730,0x826045].map(color=>new Standard({color,roughness:.93}));
 const beams=new Standard({color:'#48352c',roughness:1}),iron=new Standard({color:'#504644',roughness:.72,metalness:.35});
 const amber=new Standard({color:'#e6bd72',emissive:'#dc7d31',emissiveIntensity:.55,roughness:.78});
 const geometry=new Map();
 function box(x,y,z,w,h,d,mat){
  const k=[w,h,d].join('x');if(!geometry.has(k))geometry.set(k,new Box(w,h,d));
  const mesh=new Mesh(geometry.get(k),mat);mesh.receiveShadow=true;mesh.position.set(x,y,z);root.add(mesh);return mesh;
 }
 const count=Math.ceil((L.endX-L.startX)/.27), step=(L.endX-L.startX)/count;
 for(let j=0;j<count;j++){
  const x=L.startX+(j+.5)*step, floor=at(x,L.z).height;
  const grade=(at(x+.11,L.z).height-at(x-.11,L.z).height)/.22;
  box(x,floor-.056,L.z,step-.011,.112,L.half*2+.02,wood[(j*13+(j%3)*9)%wood.length]).rotation.z=Math.atan(grade);
 }
 for(const x of [2011.16,2014.55,2017.62,2020.63,2023.81,2026.68]){
  const deck=at(x,L.z).height;
  for(const side of [-1,1]){
   const zb=L.z+side*1.39,ground=at(x,zb).renderedGround;
   const footing=Number.isFinite(ground)?ground-.20:0;
   const foot=Math.max(.28,deck+1.03-footing);
   box(x,footing+foot*.5,zb,.21,foot,.24,beams);
   box(x,deck+.72,zb,.224,.085,.26,iron);
   if(x>=2014.55&&x<=2023.81)box(x+1.5,deck+.75,zb,3.0,.128,.126,beams);
  }
 }
 box(L.endX-.11,L.deckY+.78,L.z,.16,.17,2.87,beams);
 for(const side of [-1,1]){
  const z=L.z+side*1.4,x=L.boardX;
  box(x,L.deckY+.93,z,.23,.16,.24,iron);
  box(x,L.deckY+1.06,z,.14,.23,.15,amber);
  box(x,L.deckY+1.22,z,.23,.13,.24,iron);
 }
 const displayShip=T.makeLongship?.(137);
 if(displayShip){
  const ship=displayShip.root;
  ship.name='R54 moored charter longship';ship.position.set(2031.2,.32,L.z-6.04);ship.rotation.y=Math.PI*.5;
  displayShip.sail.scale.set(1,.34,.45);displayShip.sail.position.y=9.7;
  root.add(ship);
  for(const [a,b] of [[[2020.63,1.64,L.z-1.39],[2025.06,1.42,L.z-2.82]],[[2026.68,1.64,L.z-1.39],[2032.65,1.56,L.z-2.53]]]){
   const mid=a.map((q,i)=>(q+b[i])*.5),len=Math.hypot(...a.map((q,i)=>q-b[i]));
   const tow=box(...mid,.055,.055,len,beams);tow.lookAt(...b);
  }
 }
 const s=document.createElement('canvas');s.width=640;s.height=208;const c=s.getContext('2d');
 const g=c.createLinearGradient(0,0,0,s.height);g.addColorStop(0,'#734b2a');g.addColorStop(1,'#442e21');c.fillStyle=g;c.fillRect(0,0,s.width,s.height);
 c.strokeStyle='#e4bf7b';c.lineWidth=4;c.strokeRect(13,15,614,178);
 c.fillStyle='#fff3cf';c.textAlign='center';c.font='bold 43px Georgia';c.fillText('BOARD THE LONGSHIP',320,87);
 c.font='bold 30px Georgia';c.fillText('FROST GIANT LURE',320,148);
 const tex=new CanvasTexture(s);tex.colorSpace='srgb';tex.anisotropy=4;
 const face=new Basic({map:tex,color:'#ead3a1'}), p=new Plane(2.0,.65);
 const signX=L.boardX,signZ=L.z+1.53;
 box(signX,L.deckY+1.45,signZ,.17,1.25,.19,beams);
 box(signX,L.deckY+1.56,signZ,.19,.73,2.14,beams);
 const fs=new Mesh(p,face);fs.position.set(signX-.101,L.deckY+1.56,signZ);fs.rotation.y=-Math.PI/2;root.add(fs);
 const dockBatch=batchOpaqueStatics({parent:root,sources:root.children.filter(n=>n.isMesh&&n!==fs),origin:[L.boardX,L.deckY,L.z],label:'R59 static dock'});
 const shipMeshes=[];
 displayShip?.root.traverse(n=>{if(n.isMesh)shipMeshes.push(n);});
 const shipBatch=displayShip?batchOpaqueStatics({parent:displayShip.root,sources:shipMeshes,origin:[0,0,0],label:'R59 moored longship'}):null;
 root.userData.r59Batch={dock:dockBatch.stats,ship:shipBatch?.stats??null};
 root.dispose=()=>{dockBatch.destroy();shipBatch?.destroy();if(displayShip){const gs=new Set(),ms=new Set();displayShip.root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});for(const g of gs)g.dispose();for(const m of ms)m.dispose();}for(const g of geometry.values())g.dispose();p.dispose();tex.dispose();face.dispose();for(const m of [...wood,iron,beams,amber])m.dispose();};
 return root;
}

export function createLandingSession(host,at,{review=false,clearInput=()=>{}}={}){
 let offered=false, captured=false, awaiting=null,lastOrigin=null,openCount=0,closedCount=0,state='idle';
 const prompt=document.createElement('button');
 prompt.setAttribute('aria-label','Board the longship for the Frost Giant lure');prompt.textContent='E · Board the longship';
 prompt.className='r54-coast-prompt';prompt.hidden=true;
 const dialog=document.createElement('dialog');dialog.className='r54-coast-dialog';dialog.setAttribute('aria-label','Coastal Frost Giant lure');
 const header=document.createElement('div');header.className='r54-coast-header';
 const label=document.createElement('span');label.textContent='Coastal Frost Giant lure';
 const exit=document.createElement('button');exit.type='button';exit.textContent='Return to landing';header.append(label,exit);
 const stage=document.createElement('div');stage.className='r54-coast-stage';
 const help=document.createElement('p');help.className='r54-coast-loading';help.textContent='Boarding the longship…';stage.append(help);dialog.append(header,stage);
 const css=document.createElement('style');css.textContent=`
 .r54-coast-prompt{position:absolute;z-index:8;bottom:clamp(32px,9vh,100px);left:50%;transform:translateX(-50%);max-width:90vw;padding:12px 20px;border:1px solid #c4a575;border-radius:3px;background:#101d24ee;color:#f7dbab;font:600 15px Georgia,serif;cursor:pointer;min-height:44px}
 .r54-coast-prompt[hidden]{display:none}
 .r54-coast-dialog{position:fixed;inset:0;margin:0;padding:0;border:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;background:#101b20;color:#f4d5a2;overflow:hidden;font-family:Georgia,serif}
 .r54-coast-dialog[open]{display:grid;grid-template-rows:auto minmax(0,1fr)}
 .r54-coast-dialog::backdrop{background:#051014d6}
 .r54-coast-header{display:flex;align-items:center;justify-content:space-between;padding:5px clamp(9px,2vw,28px);border-bottom:1px solid #b49968;background:#122227;gap:12px}
 .r54-coast-header button{font:600 14px Georgia,serif;min-height:44px;border:1px solid #ae936d;color:#f4d5a2;background:#263334;padding:8px 12px;cursor:pointer}
 .r54-coast-header button:focus-visible,.r54-coast-prompt:focus-visible{outline:2px solid #ead3a1;outline-offset:2px}
 .r54-coast-stage{position:relative;overflow:hidden}
 .r54-coast-loading{position:absolute;inset:0;display:grid;place-items:center;margin:0}
 .r54-coast-loading[hidden]{display:none}
 .r54-coast-stage iframe[hidden]{display:none}
 .r54-coast-stage iframe{display:block;width:100%;height:100%;border:0}
 `;document.head.append(css);host.append(prompt);document.body.append(dialog);
 let frame=null;
 function resetLaunch(){
  clearTimeout(awaiting);awaiting=null;
  if(frame){frame.remove();frame=null;}
 }
 function close(reason='return'){
  if(!dialog.open)return false;
  resetLaunch();dialog.close();state=reason;closedCount++;
  clearInput();prompt.hidden=!offered;
  if(offered)prompt.focus({preventScroll:true});
  return true;
 }
 function begin(){
  if(!offered||dialog.open)return false;
  clearInput();
  if(document.pointerLockElement)document.exitPointerLock?.();
  captured=Boolean(offered);openCount++;
  const url=new URL('../sea/',import.meta.url);
  url.searchParams.set('objective','vanguard');
  if(review){url.searchParams.set('review','1');url.searchParams.set('capture','1');}
  state='loading';help.hidden=false;help.textContent='Boarding the longship…';
  frame=document.createElement('iframe');frame.title='Coastal encounter';frame.setAttribute('sandbox','allow-scripts allow-same-origin');frame.hidden=true;
  const child=frame;
  child.addEventListener('load',()=>{
   if(!dialog.open||frame!==child)return;
   const doc=child.contentDocument, win=child.contentWindow;
   // No arbitrary frame URL, or message-based control. This is the pinned local
   // scenario; a denied or failed load leaves the return control reachable.
   if(!doc||win.location.pathname!==url.pathname||win.location.origin!==url.origin)return;
   doc.addEventListener('click',e=>{
    const link=e.target.closest?.('a[target="_top"]');
    if(link){e.preventDefault();close('return');}
   },true);
   doc.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close('return');}},true);
   const button=doc.querySelector('#vanguard');
   if(!button)return;
   clearTimeout(awaiting);awaiting=null;
   button.click();
   if(!doc.querySelector('#title')?.hidden){
    state='failed';help.textContent='The encounter could not open. Return to the landing and try again.';return;
   }
   child.hidden=false;help.hidden=true;state='lure';child.focus({preventScroll:true});win.focus();
  });
  child.src=url.href;stage.append(child);
  prompt.hidden=true;dialog.showModal();exit.focus({preventScroll:true});
  if(frame===child)awaiting=setTimeout(()=>{if(frame!==child||state!=='loading')return;state='failed';help.textContent='The encounter could not open. Return to the landing and try again.';},15000);
  return true;
 }
 exit.addEventListener('click',()=>close());
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 prompt.addEventListener('click',begin);
 return {
  open:()=>dialog.open,
  update(p,keys,available=true){
   if(dialog.open)return true;
   offered=available&&canBoard(p,at);
   lastOrigin=p&&[p.x,p.y,p.z];
   prompt.hidden=!offered;
   if(offered&&keys?.has('e')){keys.delete('e');return begin();}
   return false;
  },
  dispose(){if(dialog.open)close();prompt.remove();dialog.remove();css.remove();},
  read:()=>({offered,captured,lastOrigin,openCount,closedCount,state,open:dialog.open,frame:frame?.getAttribute('src')??null})
 };
}
