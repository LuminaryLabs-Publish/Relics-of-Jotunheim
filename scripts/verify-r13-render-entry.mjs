import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.env.REVIEW_OUT??'artifacts/r13-render';
const url=process.env.BASE_URL??'http://127.0.0.1:43233/';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const errors=[], results=[];
try{
 const page=await browser.newPage({viewport:{width:480,height:288}});
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))errors.push(e.text());});
 const lens={eye:[-23,3.15,-20],look:[24,7.8,2],time:27.5};
 const bank={eye:[-15,1.45,-157],look:[-6,1.3,-153],time:23};
 const hash=b=>createHash('sha256').update(b).digest('hex');
 const capture=async(name,pose)=>{
  const image=await page.evaluate(p=>{
   r7WorldShot(p);const canvas=document.querySelector('canvas[data-engine]');
   return {image:canvas.toDataURL('image/png').split(',')[1],aa:JSON.parse(canvas.dataset.antialias),volume:JSON.parse(document.querySelector('aside').dataset.volume)};
  },pose);
  const {image:raw,...v}=image,b=Buffer.from(raw,'base64');
  await fs.writeFile(out+'/'+name+'.png',b);
  results.push({name,sha256:hash(b),...v});
 };
 for(const [quality,aa] of [['balanced','off'],['balanced','fxaa'],['low','fxaa']]){
  await page.goto(url+'?capture=r13&expedition=0&volume='+quality+'&aa='+aa,{waitUntil:'commit',timeout:60000});
  await page.waitForFunction(()=>typeof r7WorldShot==='function',null,{timeout:105000});
  await capture('hall-'+quality+'-'+aa,lens);
  if(aa==='fxaa'&&quality==='balanced'){
   await capture('river-r13',bank);await capture('river-r13-later',{...bank,time:23.3,delta:.3});
  }
 }
 assert.equal(results[0].aa.mode,'off');
 assert.equal(results[1].aa.mode,'fxaa');assert.ok(results[1].volume.shadows);
 assert.notEqual(results[0].sha256,results[1].sha256);
 assert.notEqual(results[2].sha256,results[3].sha256);
 assert.equal(results[4].aa.mode,'fxaa');assert.ok(results[4].volume.steps<results[1].volume.steps);
 await page.goto(url+'?capture=r13',{waitUntil:'commit',timeout:60000});
 await page.locator('canvas[data-engine]').waitFor();
 await page.waitForFunction(()=>!!document.querySelector('canvas[data-engine]')?.getContext('webgl2'),null,{timeout:60000});
 await page.clock.install();
 await page.keyboard.down('w');await page.clock.runFor(160);await page.keyboard.up('w');
 const arena=await page.locator('canvas[data-engine]').screenshot();
 await fs.writeFile(out+'/arena-r13.png',arena);
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/entry-browser.json',JSON.stringify({pass:true,renderer:'Chromium software WebGL',buildScope:process.env.BUILD_SCOPE??'Full R13',captures:results,arena:{sha256:hash(arena)},errors},null,2));
 console.log(JSON.stringify({pass:true,captures:results.map(x=>[x.name,x.aa.mode,x.volume.steps]),arena:true,errors}));
}finally{await browser.close();}
