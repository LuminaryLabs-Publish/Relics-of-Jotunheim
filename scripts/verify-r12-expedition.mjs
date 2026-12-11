import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const dir='artifacts/r12', mode=process.env.MODE??'smoke', base=process.env.BASE_URL??'http://127.0.0.1:43221/';
fs.mkdirSync(dir,{recursive:true});
const d=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:544,height:320}}),errors=[],walkLog=[];
const stepped=process.env.STEPPED==='1';
if(stepped)await p.clock.install();
const advance=()=>stepped?p.clock.fastForward(100):p.waitForTimeout(58);
p.on('pageerror',e=>errors.push(String(e)));
p.on('console',e=>{if(e.type()==='error'&&/shader|WebGL|THREE/i.test(e.text()))errors.push(e.text())});
const read=()=>p.evaluate(()=>{
 const a=document.querySelector('aside').dataset;
 return {pos:a.position.split(',').map(Number),area:a.wild,world:JSON.parse(a.world),saved:+a.collected,nav:a.home?JSON.parse(a.home):null,band:a.lighting,signs:+a.signs};
});
const capture=async (eye,look,name)=>await p.evaluate(({eye,look})=>{
 r7WorldShot({eye,look,time:31});return document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1];
},{eye,look}).then(x=>fs.writeFileSync(dir+'/'+name+'.png',Buffer.from(x,'base64')));
async function open(i){
 await p.goto(base+'?expedition='+i+'&capture=r12&volume=low',{waitUntil:'commit',timeout:70000});
 await p.waitForFunction(()=>globalThis.r7WorldShot&&document.querySelector('aside[data-position][data-world]'),null,{timeout:95000});
}
async function runner(i,branch){
 await open(i);const r=d.regions[i], f=createWorldFields({seed:d.seed+i*109});
 const points=r.routes[0].points,entry=points.at(-1), c=f.crossing(branch,branch===0?-1:-2);
 assert.ok(c&&c.mid.height>c.mid.waterHeight+0.25);
 const boundary=sampleR9Boundary({limit:r.terrain.lim,entry,field:f,authoredHeight:(x,z)=>surface(r.terrain,x,z)});
 const xAt=z=>{
  if(z<=boundary.targetZ) {
   const w=Math.max(0,Math.min(1,(boundary.targetZ-z)/22));return f.pathCenter(z)+w*w*(3-2*w)*(f.pathCenter(z,branch)-f.pathCenter(z));
  }
  if(z<=entry[2])return boundary.connectorX(z);
  const j=points.findIndex(q=>q[2]<=z);if(j<1)return points[0][0];
  const a=points[j-1],b=points[j],t=(z-a[2])/(b[2]-a[2]);return a[0]+(b[0]-a[0])*t;
 };
 const outgoing=c.north.z-12;
 let side='';
 async function lateral(key){if(side===key)return;if(side)await p.keyboard.up(side);side=key;if(side)await p.keyboard.down(side);}
 async function walk(zTarget,back=false){
  const cap=Date.now()+Number(process.env.ROUTE_DEADLINE_MS??435000),go=back?'s':'w';
  await p.keyboard.down('Shift'); await p.keyboard.down(go);
  let q=await read(), prevBand=NaN;
  try{
   while(back?q.pos[2]<zTarget:q.pos[2]>zTarget){
    const [x,,z]=q.pos, e=xAt(z+(back?.70:-.70))-x;
    await lateral(e>.34?'d':e<-.34?'a':''); await advance();q=await read();
    if(Date.now()>cap)throw Error(`Keyboard route ${i}/${branch} stopped at ${q.pos}, aiming for ${zTarget}`);
    const deck=Math.abs(q.pos[2]-c.mid.z)<3,bin=Math.floor(q.pos[2]/(deck?.35:11)); 
    if(bin!==prevBand){walkLog.push(q);prevBand=bin;if(deck||bin%3===0)console.log(i,back?'return':'out',q.pos,q.world.resident)}
   }
  }finally{await p.keyboard.up(go);await p.keyboard.up('Shift');await lateral('');}
  return q;
 }
 const first=await read();assert.equal(first.saved,0);
 const atRelic=await walk(entry[2]+1.05);
 assert.ok(Math.hypot(atRelic.pos[0]-r.sites[0].x,atRelic.pos[2]-r.sites[0].z)<r.sites[0].radius);
 await p.keyboard.press('e');await p.waitForFunction(()=>document.querySelector('aside').dataset.collected==='1');
 const beyond=await walk(outgoing);assert.equal(beyond.area,'wilds');
 await p.keyboard.press('h');await p.waitForFunction(()=>document.querySelector('aside').dataset.home);
 const homeCue=await read();
 const returned=await walk(-3,true);assert.equal(returned.area,'authored');assert.ok(Math.abs(returned.pos[0])<4);
 const deck=walkLog.filter(q=>Math.abs(q.pos[2]-c.mid.z)<1.65&&Math.abs(q.pos[0]-f.pathCenter(q.pos[2],branch))<2.2);
 assert.ok(deck.length>=2&&deck.every(q=>q.pos[1]>c.mid.waterHeight+.23),'not above water on selected deck');
 assert.ok(walkLog.every(q=>q.world.peak<=25),'hard patch cap');
 await p.keyboard.press('r');await p.waitForFunction(()=>document.querySelector('aside').dataset.position.split(',').map(Number).every(n=>Math.abs(n)<.3));
 const reset=await read();assert.equal(reset.saved,1);
 // Keystrokes alone drove the traversal. This separate scripted pose records bridge visibility.
 await capture([c.mid.x+8,4,c.mid.z-12],[c.mid.x,.7,c.mid.z+4],branch?'alternate-second-river':'original-first-river');
 return {region:r.label,branch,atRelic,beyond,homeCue,returned,reset,deck,walkLog};
}
try {
 let proof;
 if(mode==='smoke'){
  const rows=[];
  for(let i=0;i<d.regions.length;i++){
   await open(i);
   const q=await p.evaluate(({i})=>{r7WorldShot({eye:[6,4,6],look:[0,1.5,-9],time:20+i});const a=document.querySelector('aside');return {label:a.querySelector('strong').textContent,render:JSON.parse(a.dataset.renderPass),volume:JSON.parse(a.dataset.volume)}},{i});
   assert.equal(q.label,d.regions[i].label);assert.ok(q.render.draws>0&&q.volume.steps>0);
   rows.push(q);console.log(q.label,q.render.draws,q.volume.steps);
  }
  proof={mode,rows};
 }else proof={mode,clock:stepped?'browser clock advanced in 100 ms increments; keyboard and game state stay native':'wall clock, keyboard only',...await runner(mode==='alternate'?1:0,mode==='alternate'?1:0)};
 assert.deepEqual(errors,[]);fs.writeFileSync(dir+'/'+mode+(stepped?'-stepped':'')+'.json',JSON.stringify({pass:true,...proof,errors},null,2));
}finally{await b.close();}
