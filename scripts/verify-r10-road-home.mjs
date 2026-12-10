import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const r=data.regions[0],field=createWorldFields({seed:data.seed}),first=r.routes[0].points,entry=first.at(-1);
const boundary=sampleR9Boundary({limit:r.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(r.terrain,x,z)});
const dir='artifacts/r10';fs.mkdirSync(dir,{recursive:true});
const base=process.env.BASE_URL??'http://127.0.0.1:4173/';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:544,height:320}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
const open=async (capture)=>{
 await p.goto(base+'?expedition=0&volume=off'+(capture?'&capture=r9':''),{waitUntil:'commit',timeout:90000});
 await p.waitForFunction(()=>document.querySelector('aside[data-position][data-world]'),null,{timeout:95000});
};
const read=()=>p.evaluate(()=>{
 const hud=document.querySelector('aside[data-position]'),e=hud.dataset;
 return {position:e.position.split(',').map(Number),wild:e.wild,pop:JSON.parse(e.world),collected:+e.collected,home:e.home?JSON.parse(e.home):null,signs:+e.signs};
});
function xAt(z){
 if(z<=boundary.targetZ)return field.pathCenter(z);
 if(z<=entry[2])return boundary.connectorX(z);
 const j=first.findIndex(row=>row[2]<=z);
 if(j<1)return 0;
 const a=first[j-1],c=first[j],t=(z-a[2])/(c[2]-a[2]);
 return a[0]+(c[0]-a[0])*t;
}
let side='',walkLog=[];
async function changeside(key){
 if(key===side)return;
 if(side)await p.keyboard.up(side);
 side=key;if(side)await p.keyboard.down(side);
}
async function to(target,maxMs=85000,back=false){
 const started=Date.now();let q=await read(),last=Math.ceil(q.position[2]/12), go=back?'s':'w';
 await p.keyboard.down('Shift');await p.keyboard.down(go);
 try{
  while(back?q.position[2]<target:q.position[2]>target){
   if(Date.now()-started>maxMs)throw new Error('Keyboard route timed out at '+q.position+' aiming '+target);
   const [x,,z]=q.position,expected=xAt(z+(back?.65:-.65)),e=expected-x;
   await changeside(e>.43?'d':e<-.43?'a':'');
   await p.waitForTimeout(64);q=await read();
   if(last!==Math.ceil(q.position[2]/12)){last=Math.ceil(q.position[2]/12);walkLog.push(q);console.log(q.position,q.wild,q.pop.resident);}
  }
 }finally{await p.keyboard.up(go);await p.keyboard.up('Shift');await changeside('');}
 return q;
}
try{
 await open(false);await p.keyboard.down('w');
 try{await p.waitForFunction(()=>+document.querySelector('aside[data-position]').dataset.position.split(',')[2]<-1.0,null,{timeout:85000});}
 finally{await p.keyboard.up('w');}
 await p.screenshot({path:dir+'/Camp Before Wilderness.png'});
 await open(true);
 const initial=await read();assert.ok(Math.hypot(initial.position[0],initial.position[2])<.3);
 const atSite=await to(entry[2]+1.05);
 assert.ok(Math.hypot(atSite.position[0]-r.sites[0].x,atSite.position[2]-r.sites[0].z)<r.sites[0].radius);
 await p.keyboard.press('e');
 await p.waitForFunction(()=>+document.querySelector('aside[data-position]').dataset.collected===1,null,{timeout:10000});
 const seam=await to(-101);assert.equal(seam.wild,'wilds');assert.ok(seam.pop.resident>0);
 const exit=await to(-176);
 assert.equal(exit.wild,'wilds');assert.ok(exit.pop.riverPatches>0&&exit.pop.bridgePatches>0);assert.ok(exit.pop.peak<=25);
 assert.ok(walkLog.some(q=>q.position[2]<-155&&q.position[2]>-169&&q.position[1]>field.sample(q.position[0],q.position[2]).waterHeight));
 await p.keyboard.press('h');
 await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-position]').dataset.home??'null')?.station?.role==='north bank');
 const litHome=await read();assert.equal(litHome.signs,3);
 const southBank=await to(-147,60000,true);assert.notEqual(southBank.home?.status,'cross');
 const walkReturn=await to(-91,80000,true);assert.equal(walkReturn.wild,'authored');
 assert.ok(walkReturn.position[2]>-96);
 const campReturn=await to(-1.15,90000,true);assert.equal(campReturn.wild,'authored');
 assert.ok(Math.hypot(campReturn.position[0],campReturn.position[2])<3);
 assert.equal(campReturn.collected,1);assert.equal(campReturn.home?.status,'arrived');
 await p.keyboard.press('r');
 await p.waitForFunction(()=>{const q=document.querySelector('aside[data-position]').dataset.position.split(',').map(Number);return Math.hypot(q[0],q[2])<.3;},null,{timeout:22000});
 const reset=await read();assert.equal(reset.collected,1);
 await p.evaluate(v=>r7WorldShot(v),{eye:[-6,2.2,-167],look:[-5,1.35,-154]});
 await p.locator('canvas[data-engine]').screenshot({path:dir+'/Campward Bridge.png'});
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/world-browser.json',JSON.stringify({pass:true,mode:'real keyboard, normal live-render smoke; long walk using capture-only fixed camera renderer, native game input and movement unchanged',initial,atSite,seam,exit,litHome,southBank,walkReturn,campReturn,reset,walkLog,errors},null,2));
}finally{await b.close();}
