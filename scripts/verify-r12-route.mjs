import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const chapter=Number(process.env.CHAPTER??1),branch=chapter===1?1:0;
const r=data.regions[chapter],field=createWorldFields({seed:data.seed+chapter*109}),first=r.routes[0].points,entry=first.at(-1);
const boundary=sampleR9Boundary({limit:r.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(r.terrain,x,z)});
const dir='artifacts/r12-world';fs.mkdirSync(dir,{recursive:true});
const base=process.env.BASE_URL??'http://127.0.0.1:4173/';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:544,height:320}}),errors=[];
const stepped=process.env.WALL_CLOCK!=='1';
if(stepped)await p.clock.install();
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
const open=async (capture)=>{
 await p.goto(base+'?expedition='+chapter+'&volume=low'+(capture?'&capture=r11':''),{waitUntil:'commit',timeout:90000});
 await p.waitForFunction(()=>document.querySelector('aside[data-position][data-world]'),null,{timeout:95000});
};
const still=async file=>fs.writeFileSync(file,Buffer.from(await p.evaluate(()=>document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1]),'base64'));
const read=()=>p.evaluate(()=>{
 const hud=document.querySelector('aside[data-position]'),e=hud.dataset;
 return {position:e.position.split(',').map(Number),wild:e.wild,pop:JSON.parse(e.world),collected:+e.collected};
});
function xAt(z){
 if(z<=boundary.targetZ)return field.pathCenter(z,branch&&z<-183?1:0);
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
   if(stepped)await p.clock.runFor(140);else await p.waitForTimeout(45);q=await read();
   if(last!==Math.ceil(q.position[2]/12)){last=Math.ceil(q.position[2]/12);walkLog.push(q);console.log(q.position,q.wild,q.pop.resident);}
  }
 }finally{await p.keyboard.up(go);await p.keyboard.up('Shift');await changeside('');}
 return q;
}
try{
 await open(true);
 await p.evaluate(v=>r7WorldShot(v),{eye:[6,4,6],look:[0,1,-6]});
 await still(dir+'/camp-'+chapter+'.png');
 const initial=await read();assert.ok(Math.hypot(initial.position[0],initial.position[2])<.3);
 const atSite=await to(entry[2]+1.05);
 assert.ok(Math.hypot(atSite.position[0]-r.sites[0].x,atSite.position[2]-r.sites[0].z)<r.sites[0].radius);
 await p.keyboard.press('e');
 await p.waitForFunction(()=>+document.querySelector('aside[data-position]').dataset.collected===1,null,{timeout:10000});
 const seam=await to(-101);assert.equal(seam.wild,'wilds');assert.ok(seam.pop.resident>0);
 const band=branch?-2:-1,crossing=field.crossing(branch,band),crossingSamples=[];
 assert.ok(crossing);
 const rolling=await to(crossing.south.z+1,240000);
 for(const d of [1.4,0,-1.6]){
  const q=await to(crossing.mid.z+d,25000);
  const [x,y,z]=q.position,s=field.sample(x,z);
  assert.equal(s.route,branch);assert.ok(s.wet&&s.bridge&&y>s.waterHeight+.25,JSON.stringify({q,s}));
  crossingSamples.push(q);
 }
 const exit=await to(crossing.north.z-6,30000);
 assert.equal(exit.wild,'wilds');assert.ok(exit.pop.riverPatches>0&&exit.pop.bridgePatches>0);assert.ok(exit.pop.peak<=25);
 // Sample the same real bridge while returning, not just the far exit.
 const midReturn=await to(crossing.mid.z,26000,true);
 const [rx,ry,rz]=midReturn.position,returnSample=field.sample(rx,rz);
 assert.equal(returnSample.route,branch);assert.ok(ry>returnSample.waterHeight+.25);
 const walkReturn=await to(-91,240000,true);assert.equal(walkReturn.wild,'authored');
 assert.ok(walkReturn.position[2]>-96);
 await p.keyboard.press('r');
 await p.waitForFunction(()=>{const q=document.querySelector('aside[data-position]').dataset.position.split(',').map(Number);return Math.hypot(q[0],q[2])<.3;},null,{timeout:22000});
 const reset=await read();assert.equal(reset.collected,1);
 assert.equal(exit.pop.stage,5);
 await p.evaluate(v=>r7WorldShot(v),{eye:[crossing.mid.x-7,3.5,crossing.south.z+4],look:[crossing.mid.x,.3,crossing.mid.z]});
 await still(dir+'/crossing-'+chapter+'.png');
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/route-'+chapter+'.json',JSON.stringify({pass:true,mode:'real keyboard in production-capture mode; renderer independently invoked',steppedFixtureClock:stepped,chapter,branch,initial,atSite,seam,crossing,rolling,crossingSamples,exit,midReturn,walkReturn,reset,walkLog,errors},null,2));
}finally{await b.close();}
