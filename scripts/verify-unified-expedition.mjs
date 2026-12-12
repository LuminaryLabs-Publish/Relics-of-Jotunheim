import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
import {ATLAS} from '../public/assets/roj-runtime/assets/east-coast-road-atlas-r53.mjs';
const base=process.env.BASE_URL,draw=process.env.ROJ_CAPTURES!=='0',compact=process.env.ROJ_COMPACT==='1',dir='evidence/relief-pass04';
await fs.mkdir(dir,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:1152,height:648},reducedMotion:'reduce'});
const errors=[],points=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/.test(m.text()))errors.push(m.text());});
let review;
try{
 await p.goto(base+'?journey=setup&review=1&volume=low&worldPass=10&seed=90121'+(compact?'&pace=compact':''));
 await p.getByRole('button',{name:'Character Creator'}).click();
 await p.locator('#jr-preset').selectOption('hearth-21');await p.locator('#jr-hair').selectOption('braid');
 await p.waitForTimeout(1000);
 await p.getByRole('button',{name:'Begin relic expedition'}).click();
 await p.waitForFunction(()=>window.rojReview&&window.rojUnifiedJourney,null,{timeout:90000});
 const article=()=>p.evaluate(()=>({doc:performance.timeOrigin,visits:performance.getEntriesByType('navigation').length,url:location.pathname}));
 const initialDoc=await article();
 const q=()=>p.evaluate(()=>({position:rojReview({seconds:0}).position,time:rojReview({seconds:0}).time,journey:rojUnifiedJourney()}));
 const step=(seconds,look,render=false)=>p.evaluate(({seconds,look,render})=>rojReview({seconds,look,render}),{seconds,look,render});
 const key=async k=>{await p.keyboard.press(k);await step(.11)};
 const snap=async(name,look)=>{if(!draw||process.env.ROJ_CAPTURES==='summit'&&name!=='07-final-relic')return;await step(.06,look,true);await p.screenshot({path:dir+'/'+name+'.jpg',quality:88,timeout:90000});};
 const walk=async(x,z,{sprint=false,tolerance=.85,n=12}={})=>p.evaluate(({x,z,sprint,tolerance,n})=>{
  const evt=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
  if(sprint)evt('keydown','Shift');evt('keydown','w');
  let pos, min=0;
  for(let i=0;i<n;i++){
   pos=rojReview({seconds:0}).position;const dx=x-pos[0],dz=z-pos[2],d=Math.hypot(dx,dz);min=d;
   if(d<tolerance)break;
   const look=[Math.atan2(-dx,-dz),.24];
   rojReview({seconds:Math.min(1.35,Math.max(.13,d/(sprint?8.4:6.2))),look});
  }
  evt('keyup','w');if(sprint)evt('keyup','Shift');
  return {pos,min};
 },{x,z,sprint,tolerance,n});
 const road=async(end,dir)=>p.evaluate(async ({end,dir,atlas})=>{
  const pos=()=>rojReview({seconds:0}).position;
  const {eastTrailZ:exact}=await import(new URL("./assets/roj-runtime/assets/east-coast-road-r53.mjs",location.href).href);
  function center(x){
   if(x>=atlas.end)return exact(x);
   const z0=atlas.zs.at(-1);
   if(x>=atlas.end){const u=Math.max(0,Math.min(1,(x-atlas.end)/31)),t=u*u*(3-2*u);
    const base=28.465115926030307;return z0+(base-z0)*t;}
   const q=Math.max(0,(x-atlas.x0)/atlas.step),i=Math.min(atlas.zs.length-2,Math.floor(q)),t=Math.min(1,q-i);return atlas.zs[i]+(atlas.zs[i+1]-atlas.zs[i])*t;
  }
  const evt=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
  let p=pos(),best=dir*p[0],stalls=0,lateral=0,ticks=0, maxOffset=0;
  evt('keydown','Shift');evt('keydown','w');
  while(dir*(end-p[0])>.97 && ticks<590){
   const tx=dir>0?Math.min(end,p[0]+4.55):Math.max(end,p[0]-4.55),tz=center(tx)+lateral;
   const dx=tx-p[0],dz=tz-p[2];
   rojReview({seconds:Math.min(.51,Math.max(.13,Math.hypot(dx,dz)/7.8)),look:[Math.atan2(-dx,-dz),.22]});p=pos();ticks++;
   if(dir*p[0]>best+.42){best=dir*p[0];stalls=0; if(lateral)lateral*=.73;}
   else if(++stalls%6===0){const slot=stalls/6;lateral=[1.12,-1.25,2.0,-2.08,3.5,-3.7,5.1,-5.4][(slot-1)%8];}
   if(stalls>63)break;
   maxOffset=Math.max(maxOffset,Math.abs(p[2]-center(p[0])));
  }
  evt('keyup','w');evt('keyup','Shift');
  return {end,position:p,ticks,maxOffset,stalls};
 },{end,dir,atlas:ATLAS});
 let state=await q();const {shrine,board,final}=state.journey.anchors;
 assert.equal(state.journey.stage,'surface');assert(Math.abs(state.position[0])<.2);
 await walk(shrine.x,shrine.z-1.55,{tolerance:.53});await key('e');
 assert((await q()).journey.state.stone);
 await snap('01-hearthward',[Math.PI,.18]);
 // Thread the original town streets into the authored east coast atlas.
 for(const [x,z] of [[5,0],[11,-3],[17,-5],[26,-9],[29,-11.54],[40,-17.2]])await walk(x,z);
 for(const x of [306,754,1194,1628,1929,1983,2009]){
  const r=await road(x,1);points.push(r);console.log('walked',r.position);
  assert(x-r.position[0]<1.6,JSON.stringify(r));
  if(x===1194)await snap('02-east-road',[-Math.PI/2,.16]);
 }
 await walk(2015,board.z,{tolerance:.67});await walk(board.x,board.z,{tolerance:.62});
 state=await q();assert(Math.hypot(state.position[0]-board.x,state.position[2]-board.z)<1.0);
 await snap('03-longship-landing',[-Math.PI/2,.09]);
 await key('e');assert.equal((await q()).journey.stage,'sailing');
 await p.keyboard.down('w');await step(2.4);await snap('04-crossing');
 await step(2.6);await step(2.9);await p.keyboard.up('w');
 await step(.1);
 state=await q();assert.equal(state.journey.stage,'interior',JSON.stringify(state));
 // Keys still flow through the same native window; only the encounter camera and input handling change.
 async function iw(x,z){
  for(const [i,t] of [[0,x],[2,z],[0,x],[2,z]])for(let j=0,last;j<6;j++){
   const now=await q(),v=now.journey.actor;if(!v)return;
   const d=t-v[i];if(Math.abs(d)<.135||last===v[i])break;last=v[i];
   const k=i===0?(d>0?'d':'a'):(d>0?'s':'w');
   await p.keyboard.down(k);await step(Math.min(2.9,Math.abs(d)/4.85));await p.keyboard.up(k);
  }
 }
 const rooms=[];
 for(let i=0;i<4;i++){
  state=await q();const {plan}=state.journey.interior,start=state.time;
  for(const rune of plan.order){const g=plan.group.find(g=>g.name===rune);await iw(g.x,g.z+.60);await key('e');}
  for(const [hi,lo] of plan.gaps){
   await iw(0,hi+.30);await p.keyboard.press('Space');await p.keyboard.down('w');
   await step((hi-lo+.85)/4.85);await p.keyboard.up('w');await step(.49);
   assert((await q()).journey.actor[2]<lo-.13);
  }
  for(let count=0;count<260;count++){
   state=await q();const it=state.journey.interior,v=state.journey.actor;
   if(it.onGate)break;
   const map=it.mobs.map(m=>[m,Math.hypot(v[0]-m.x,v[2]-m.z)]).sort((a,b)=>a[1]-b[1]);
   if(!map.length){
    if(!compact){await iw(3.8,-plan.length+12);await step(3);await step(3);await step(3);}
    else await step(.12);
    continue;
   }
   const [m,d]=map[0];if(d>1.89)await iw(m.x-(m.x-v[0])/d*1.55,m.z-(m.z-v[2])/d*1.55);
   await key('f');await step(.34);
  }
  const proof=await q();
  assert(proof.journey.interior.onGate,JSON.stringify(proof.journey.interior));
  if(i===3){assert(proof.journey.interior.prizeVisible);await snap('05-prism-sanctum');}
  await iw(0,-plan.length+1.15);
  rooms.push({room:plan.name,elapsed:(await q()).time-start,pressure:proof.journey.interior.pressureIndex,stats:proof.journey.interior.stats});
  await key('e');console.log('cleared',plan.name);
 }
 state=await q();assert.equal(state.journey.stage,'surface');
 assert(state.journey.state.stone&&state.journey.state.fang&&state.journey.state.prism);
 assert.deepEqual(state.journey.enteredAt,state.journey.returnedAt);
 const dockDelta=Math.hypot(state.position[0]-state.journey.enteredAt.x,state.position[2]-state.journey.enteredAt.z);assert(dockDelta<.15);
 await key('r');assert((await q()).journey.state.imbued);
 await snap('06-same-landing',[-Math.PI/2,.19]);
 await walk(2013,board.z);const retreat=await road(final.x,-1);points.push(retreat);assert(retreat.position[0]-final.x<1.55);
 await walk(final.x,final.z-1.6,{tolerance:.63});await key('e');
 state=await q();assert.equal(state.journey.stage,'northern-ascent',JSON.stringify(state));
 assert.equal(state.journey.state.won,false);
 const climb=await p.evaluate(()=>{
  const route=rojUnifiedJourney().northern.trail.slice(1),last=route.at(-1),prev=route.at(-2),d=Math.hypot(last[0]-prev[0],last[1]-prev[1]);
  route[route.length-1]=last.map((v,i)=>v+(prev[i]-v)*3.1/d);
  const fire=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
  fire('keydown','w');
  try{
   for(const [x,z] of route){
    let pose,dist;
    for(let j=0;j<150;j++){
     pose=rojUnifiedJourney().northern.actor;dist=Math.hypot(x-pose[0],z-pose[2]);if(dist<.42)break;
     rojNorthernAim(x,z);rojReview({seconds:Math.min(1.5,Math.max(.045,dist/6.1))});
    }
    if(dist>1.4)throw Error(JSON.stringify({pose,target:[x,z],dist}));
   }
  }finally{fire('keyup','w');}
  return rojUnifiedJourney().northern;
 });
 assert(climb.ready&&climb.walked>2200,JSON.stringify(climb));
 await key('e');state=await q();assert(state.journey.state.won,JSON.stringify(state));
 await snap('07-final-relic',[Math.PI,.14]);
 assert.deepEqual(await article(),initialDoc);
 assert.deepEqual(errors,[]);
 review={ok:true,initialDoc,route:points,worldDistance:board.x,rooms,dockDelta,climb,elapsedSeconds:state.journey.totalSeconds,final:state,errors,compact,controls:'Native keyboard input and existing fixed-step review clock; no teleport or state injection.'};
 console.log('PASS',JSON.stringify({seconds:review.elapsedSeconds,rooms:rooms.map(a=>a.elapsed),walked:climb.walked,dockDelta}));
} catch(e){review={ok:false,error:e.message,points,errors};throw e;}
finally{await fs.writeFile(dir+'/unified-world-proof'+(compact?'-compact':'')+'.json',JSON.stringify(review,null,2));await b.close();}
