import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createWorldFields} from '../src/r9-world-fields.js';
import {createLongStations} from '../src/r14-long-geography.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json')),dir='artifacts/r14-world';
fs.mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:640,height:372}}),issues=[];
 p.on('pageerror',e=>issues.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&/GL_INVALID|THREE|WebGL|shader/i.test(e.text()))issues.push(e.text())});
 const rows=[];
 for(const [chapter,index] of [[0,5],[4,4]]){
  const region=data.regions[chapter],seed=data.seed+chapter*109,field=createWorldFields({seed,longPass:5});
  const boundary=sampleR9Boundary({limit:region.terrain.lim,entry:region.routes[0].points.at(-1),field,authoredHeight:(x,z)=>surface(region.terrain,x,z)});
  const markers=createLongStations({seed,field,stage:5,at:boundary.at}),q=markers.station(index);assert.ok(q);
  await p.goto((process.env.BASE_URL??'http://127.0.0.1:4173/')+'?expedition='+chapter+'&r14Pass=5&volume=low&capture=r14',{waitUntil:'commit',timeout:90000});
  await p.waitForFunction(()=>typeof globalThis.r7WorldShot==='function',null,{timeout:80000});
  const scene=await p.evaluate(({x,z,postX})=>{
   r7WorldShot({eye:[x-4,3.4,z+11],look:[postX,2.06,z-4],time:47,delta:1/60});
   const h=document.querySelector('aside[data-render-pass]');
   return {render:JSON.parse(h.dataset.renderPass),image:document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1]};
  },q);
  const w=scene.render.world;assert.ok(w.resident>0&&w.resident<=25&&w.distantStations>0);
  assert.ok(w.longPass===5);assert.ok(-q.z>=3500);
  fs.writeFileSync(dir+'/waystone-'+chapter+'.png',Buffer.from(scene.image,'base64'));
  rows.push({chapter,waystone:q,world:w,draws:scene.render.draws});
  console.log('waystone Chromium',chapter,q.km,w.resident,w.distantStations,scene.render.draws);
 }
 assert.deepEqual(issues,[]);
 fs.writeFileSync(dir+'/deep-render.json',JSON.stringify({method:'exact production browser using camera proof poses; not a multi-km manual play or FPS claim',rows,issues},null,2));
}finally{await browser.close();}
