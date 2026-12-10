import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createWorldFields} from '../src/r9-world-fields.js';
const out='artifacts/r11';fs.mkdirSync(out+'/frames',{recursive:true});
const root=process.env.BASE_URL??'http://127.0.0.1:4173/';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await browser.newPage({viewport:{width:576,height:344}}),issues=[];
p.on('pageerror',e=>issues.push(String(e)));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION|Framebuffer/.test(e.text()))issues.push(e.text());});
const mix=(a,b,t)=>a+(b-a)*t, f=createWorldFields({seed:90121+109});
const shots=[
 {scene:0,label:'Sun breaks and moving layered cloud',pose:t=>({eye:[mix(-27,-21,t),2.4,-24+6*t],look:[27,8+6*t,1+5*t]})},
 {scene:0,label:'Forest silhouettes and local stand variation',pose:t=>({eye:[mix(6.5,9,t),1.68,-14-8*t],look:[mix(13,18,t),3.5,-27-4*t]})},
 {scene:0,label:'Water and bridge crossing in the assembled world',pose:t=>({eye:[-15+4*t,3.7-1.5*t,-166+9*t],look:[-4,1.0,-156+2*t]})},
 {scene:1,label:'Second seed, alternate road and southern wilderness',pose:t=>{const z=-317-106*t;return {eye:[f.pathCenter(z,1)+4,5.3,z],look:[f.pathCenter(z-14,1),1.8,z-20]};}}
];
const records=[];let n=0;
try{
 for(const [cut,s] of shots.entries()){
  await p.goto(root+'?expedition='+s.scene+'&capture=r11&r11Pass=5',{waitUntil:'commit',timeout:120000});
  await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:150000});
  for(let i=0;i<40;i++){
   const q=i/39,t=q*q*(3-2*q),file=out+'/frames/'+String(n++).padStart(4,'0')+'.jpg';
   const raw=await p.evaluate(a=>{r7WorldShot(a);return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.92).split(',')[1];},{...s.pose(t),delta:.045,time:42+q*14});
   fs.writeFileSync(file,Buffer.from(raw,'base64'));
   if(i===22){fs.copyFileSync(file,out+'/reel-view-'+cut+'.jpg');const row=JSON.parse(await p.locator('aside').getAttribute('data-render-pass'));records.push({cut,scene:s.scene,label:s.label,pose:s.pose(t),render:row});}
  }
  console.log('R11 clean reel cut',cut+1);
 }
 assert.equal(n,160);assert.deepEqual(issues,[]);
 fs.writeFileSync(out+'/reel.json',JSON.stringify({pass:true,source:'actual Chromium game canvas; cinematic camera','frames':160,'sourceFps':8/3,'duration':60,'mode':'motion-compensated interpolation within scene, no added text',records,issues},null,2));
}finally{console.log(issues);await browser.close();}
