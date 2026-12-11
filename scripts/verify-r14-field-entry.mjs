import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';

const data=JSON.parse(readFileSync('public/expedition/content.json')),chapter=Number(process.env.CHAPTER??1),region=data.regions[chapter];
const field=createWorldFields({seed:data.seed+chapter*109}),points=region.routes[0].points,entry=points.at(-1);
const boundary=sampleR9Boundary({limit:region.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
const dir='artifacts/r14-field';mkdirSync(dir,{recursive:true});
const target=process.env.BASE_URL??'http://127.0.0.1:43331/';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:400,height:236}}),errors=[],events=[];
await page.clock.install();
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
const sample=()=>page.evaluate(()=>{
 const hud=document.querySelector('aside[data-position]'),field=document.querySelector('#roj-field-enemies');
 return {p:hud.dataset.position.split(',').map(Number),world:JSON.parse(hud.dataset.world),field:JSON.parse(field.dataset.field)};
});
const routeAt=z=>{
 if(z<=boundary.targetZ)return field.pathCenter(z);
 if(z<=entry[2])return boundary.connectorX(z);
 const j=points.findIndex(p=>p[2]<=z);
 if(j<1)return points[0][0];
 const a=points[j-1],b=points[j],w=(z-a[2])/(b[2]-a[2]);return a[0]+(b[0]-a[0])*w;
};
let held=new Set();
async function control(next){
 for(const x of held)if(!next.has(x))await page.keyboard.up(x);
 for(const x of next)if(!held.has(x))await page.keyboard.down(x);
 held=next;
}
const step=ms=>page.clock.fastForward(ms);
const fail=(message)=>{throw Error(message);};
let q;
try{
 await page.goto(target+'?expedition='+chapter+'&r14Pass=5&capture=r11&captureHud=1&volume=low',{waitUntil:'commit',timeout:90000});
 await page.waitForFunction(()=>document.querySelector('#roj-field-enemies')?.dataset.field&&document.querySelector('aside[data-position]'),null,{timeout:95000});
 q=await sample();events.push({name:'camp',...q});
 assert.equal(q.field.live,0);assert.ok(Math.hypot(q.p[0],q.p[2])<.6);
 // Sprint only along the actual road. Normal keyboard events, no direct pose changes.
 let lastZ=0;
 for(let i=0;i<750&&!q.field.position;i++){
  const [x,,z]=q.p,err=routeAt(z-.6)-x;
  await control(new Set(['Shift','w',...(Math.abs(err)>.46?[err>0?'d':'a']:[])]));
  await step(100);q=await sample();
  if(Math.abs(z-lastZ)>24){lastZ=z;console.log('route',q.p,q.field.phase);}
  if(z<-211)fail('No nearby wild rival after first route corridor');
 }
 assert.ok(q.field.position,'wild rival never appeared');
 const rival=q.field,spot=rival.position;
 assert.equal(rival.phase,'watching');assert.equal(rival.started,0);assert.ok(rival.live<=1);
 events.push({name:'rival visible while road is safe',...q});
 // Close across the shoulder to opt in, and then use the same path to opt out.
 for(let i=0;i<120&&q.field.started===0;i++){
  const [x,,z]=q.p,a=spot.x-x,b=spot.z-z,keys=[];
  if(Math.abs(a)>.25)keys.push(a>0?'d':'a');
  if(Math.abs(b)>.25)keys.push(b>0?'s':'w');
  await control(new Set(keys));await step(100);q=await sample();
 }
 assert.equal(q.field.started,1,JSON.stringify(q));assert.ok(q.field.live<=1);
 events.push({name:'shoulder encounter engaged',...q});
 for(let i=0;i<100&&q.field.escaped===0;i++){
  const [x,,z]=q.p,a=routeAt(z)-x;
  await control(new Set(Math.abs(a)>.1?[a>0?'d':'a']:[]));await step(100);q=await sample();
 }
 assert.equal(q.field.escaped,1,JSON.stringify(q));assert.equal(q.field.live,0);assert.equal(q.field.playerHP,100);
 events.push({name:'back on road, hostile encounter cleared',...q});
 await control(new Set());await page.keyboard.press('r');await step(100);q=await sample();
 assert.ok(Math.hypot(q.p[0],q.p[2])<.6);assert.equal(q.field.live,0);assert.equal(q.field.peak,1);
 events.push({name:'clean restart',...q});
 assert.deepEqual(errors,[]);
 const report={pass:true,mode:'real keyboard in production-capture mode using bounded stepped browser clock; no player teleport',chapter,events,errors};
 writeFileSync(dir+'/native-entry.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}catch(e){writeFileSync(dir+'/native-entry.json',JSON.stringify({pass:false,chapter,last:q,events,errors,failure:String(e)},null,2)+'\n');throw e;}
finally{await browser.close();}
