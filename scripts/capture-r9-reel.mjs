import {chromium} from 'playwright';
import assert from 'node:assert/strict';import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',dir='artifacts/r9';fs.mkdirSync(dir+'/frames',{recursive:true});
const r=createWorldFields({seed:90121,pass:10});
const bridge=[...Array.from({length:400},(_,i)=>-120-i*.25)].find(z=>r.sample(r.pathCenter(z),z).bridge);assert.ok(bridge);
const passage=[r.pathCenter(bridge-4),bridge-4], b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:600,height:360}}),errors=[];
p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION/.test(e.text()))errors.push(e.text());});
const options=[
 ['Canopy light',{}],
 ['The timberline',{}],
 ['River-cut valley',{}],
 ['Paths beyond the authored map',{}]
];
try{
 await p.goto(base+'?expedition=0&capture=r9',{waitUntil:'commit',timeout:140000});
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:140000});
 let f=0;const views=[];
 for(const [i,[name]] of options.entries()){
  for(let j=0;j<40;j++){
   const t=j/39;let eye,look;
   if(i===0){eye=[-19+9*t,2.1+.14*t,-18+4*t];look=[12+1*t,6.2,1+7*t];}
   if(i===1){const z=-75-43*t,x=10.7+(r.pathCenter(-118)-10.7)*(t*t*(3-2*t));eye=[x+1.5,2.44+.7*t,z];look=[x-1,1.5,z-11];}
   if(i===2){const x=passage[0]-17+15*t,z=passage[1]+14-8*t;eye=[x,7.8-3.2*t,z];look=[passage[0]+4,1.1,passage[1]-3];}
   if(i===3){const z=passage[1]-15-193*t,x=r.pathCenter(z);eye=[x+5.3,4.2,z];look=[r.pathCenter(z-16),1.9,z-20];}
   const path=dir+'/frames/'+String(f).padStart(4,'0')+'.jpg';
   if(!fs.existsSync(path)){
    const raw=await p.evaluate(v=>{r7WorldShot(v);return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.88).split(',')[1];},{eye,look,delta:.04});
    fs.writeFileSync(path,Buffer.from(raw,'base64'));
    if(j===20)fs.copyFileSync(path,dir+'/reel-view-'+i+'.jpg');
   }
   f++;
  }
  const view=JSON.parse(await p.locator('aside').getAttribute('data-volume'));views.push({name,view});console.log(views.at(-1));
 }
 assert.equal(f,160);assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/reel.json',JSON.stringify({pass:true,seeds:[90121],duration:60,frames:160,captureFps:8/3,passProfile:10,bridge:passage,views,errors},null,2));
}finally{console.log(errors);await b.close();}
