import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {createR13RouteSpec} from '../src/r13-world-route.js';
const d=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r13-world';
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:520,height:304}}),errors=[],boot=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
 const read=()=>p.evaluate(()=>{
  const h=document.querySelector('aside[data-survey]');
  return {survey:JSON.parse(h.dataset.survey),position:h.dataset.position.split(',').map(Number),wild:h.dataset.wild,runes:Number(h.dataset.collected)};
 });
 for(let i=0;i<6;i++){
  await p.goto(base+'?expedition='+i+'&capture=r13&volume=low',{waitUntil:'commit',timeout:40000});
  await p.waitForFunction(()=>!!document.querySelector('aside[data-survey][data-position]'),null,{timeout:60000});
  const s=await read();assert.ok(s.survey.id.includes(d.regions[i].id)&&s.survey.completed===0);
  boot.push({chapter:i,...s});
  console.log('survey mounted',i,s.survey.label);
 }
 fs.writeFileSync(out+'/browser-boot.json',JSON.stringify({proof:'six exact bundled browser routes, independently booted; not all six played',boot,errors},null,2));
 assert.deepEqual(errors,[]);
 const i=0,r=d.regions[i],road=r.routes[0].points,entry=road.at(-1);
 const field=createWorldFields({seed:d.seed}),boundary=sampleR9Boundary({limit:r.terrain.lim,entry,field,authoredHeight:(x,z)=>surface(r.terrain,x,z)});
 const spec=createR13RouteSpec(r,{field,boundary,at:boundary.at});
 const xAt=z=>{
  if(z<=boundary.targetZ)return field.pathCenter(z);
  if(z<=entry[2])return boundary.connectorX(z);
  const j=road.findIndex(row=>row[2]<=z);
  if(j<1)return 0;
  const a=road[j-1],c=road[j],t=(z-a[2])/(c[2]-a[2]);return a[0]+(c[0]-a[0])*t;
 };
 await p.goto(base+'?expedition=0&capture=r13&volume=low',{waitUntil:'commit',timeout:40000});
 await p.waitForFunction(()=>!!document.querySelector('aside[data-survey][data-position]'),null,{timeout:60000});
 let side='',stages=[];
 const change=async want=>{if(want===side)return;if(side)await p.keyboard.up(side);side=want;if(side)await p.keyboard.down(side);};
 async function follow(goal,back=false){
  const go=back?'s':'w',start=Date.now();await p.keyboard.down('Shift');await p.keyboard.down(go);
  try{
   for(;;){
    const s=await read(),[x,,z]=s.position;
    if(back?z>=goal:z<=goal)break;
    if(Date.now()-start>150000)throw new Error('survey movement timed out at '+s.position+' for '+goal);
    const delta=xAt(z+(back?.75:-.75))-x;
    await change(delta>.44?'d':delta<-.44?'a':'');
    await p.waitForTimeout(52);
   }
  }finally{await p.keyboard.up(go);await p.keyboard.up('Shift');await change('');}
 }
 async function checkTarget(target,expected){
  let s=await read(),[x,,z]=s.position;
  assert.ok(Math.hypot(x-target.x,z-target.z)<=2.4,JSON.stringify({state:s,target}));
  if(target.kind==='steady')await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-survey]').dataset.survey).ready,null,{timeout:12000});
  await p.keyboard.press('e');
  await p.waitForFunction(({n,report})=>{
   const stage=JSON.parse(document.querySelector('aside[data-survey]').dataset.survey);
   return report?stage.phase==='reported':stage.completed>=n;
  },{n:expected,report:target===spec.report},{timeout:12000}); 
  stages.push(await read());
  console.log('physical station',target.role,stages.at(-1).position);
 }
 for(const [index,target] of spec.stations.entries()){
  await follow(target.z+.65);
  await checkTarget(target,index+1);
 }
 await follow(-.9,true);
 await checkTarget(spec.report,3);
 const done=await read();assert.equal(done.survey.phase,'reported');
 await p.reload({waitUntil:'commit',timeout:40000});
 await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-survey]')?.dataset.survey??'null')?.phase==='reported',null,{timeout:20000});
 assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/browser-survey.json',JSON.stringify({proof:'real keyboard, full Hymir’s Hall out-and-back survey, loaded production build in capture mode; no frame-rate claim',done,stages,reloaded:await read(),errors},null,2));
}finally{await b.close();}
