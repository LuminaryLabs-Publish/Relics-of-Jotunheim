import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
import {sampleR9Boundary} from '../src/r9-world-stream.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createRoadHome} from '../src/r10-road-home.js';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json')),r=data.regions[0],field=createWorldFields({seed:data.seed});
const boundary=sampleR9Boundary({limit:96,entry:r.routes[0].points.at(-1),field,authoredHeight:(x,z)=>surface(r.terrain,x,z)});
const route=createRoadHome(r,{boundary,field,at:boundary.at});assert.ok(route.crossing);
const out='artifacts/r10';fs.mkdirSync(out+'/frames',{recursive:true});const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:600,height:360}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION/.test(e.text()))errors.push(e.text());});
const mix=(a,b,t)=>a+(b-a)*t;
try{
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:4173/')+'?expedition=0&capture=r9',{waitUntil:'commit',timeout:100000});
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:150000});
 let f=0;
 for(let i=0;i<4;i++){
  for(let j=0;j<40;j++){
   const t=j/39;let eye,look;
   if(i<2){
    const q=route.boards.find(x=>x.role===(i===0?'north bank':'timberline'));assert.ok(q);
    const x=q.x,z=q.z;
    eye=[mix(x-1.15,x-.3,t),1.71,mix(z-6.5,z-2.8,t)];look=[x,1.48,z];
   }
   if(i>=2){
    const z=i===2?mix(route.crossing.north.z-2,route.crossing.south.z+3,t):mix(-94,route.clearing.z+5,t);
    eye=[route.center(z)-.55,2.05,z];look=[route.center(z+6),1.35,z+6];
   }
   const jpeg=await p.evaluate(v=>{r7WorldShot(v);return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.90).split(',')[1];},{eye,look,delta:.04});
   const path=out+'/frames/'+String(f++).padStart(4,'0')+'.jpg';fs.writeFileSync(path,Buffer.from(jpeg,'base64'));if(j===23)fs.copyFileSync(path,out+'/view-'+i+'.jpg');
  }
  console.log('return reel cut',i+1);
 }
 assert.equal(f,160);assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/reel.json',JSON.stringify({pass:true,frames:f,fps:8/3,seconds:60,worldSeed:field.seed,targets:route.boards,errors},null,2));
}finally{await b.close();}
