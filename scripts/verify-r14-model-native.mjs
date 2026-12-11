import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {enemyCatalog} from '../src/r13-enemy-catalog.js';
const dir='artifacts/r14-model';
await mkdir(dir,{recursive:true});
const base=process.env.BASE_URL??'http://127.0.0.1:43327/';
const had=process.env.CHROMIUM;
const browser=await chromium.launch({headless:true,executablePath:had,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1}),reports=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
const saved=new Set(['hearth-votary','avalanche-kin','quarry-cantor','fir-ghost','rust-lantern','sky-veil','snow-track']);
const reps=process.env.R13_NATIVE_ALL==='1'?enemyCatalog:enemyCatalog.filter(p=>saved.has(p.id));
try{
 await page.goto(new URL('enemy-foundry.html?capture=1&quality=low',base).href,{waitUntil:'commit',timeout:60000});
 await page.waitForFunction(()=>typeof globalThis.rojFoundryShot==='function',null,{timeout:120000});
 for(const p of reps){
  const r=await page.evaluate(id=>{
   const front=globalThis.rojFoundryShot({id,yaw:Math.PI});
   const side=globalThis.rojFoundryShot({id,yaw:Math.PI*.52,pose:true});
   return {front,side};
  },p.id);
  const front=Buffer.from(r.front.image.split(',')[1],'base64'),side=Buffer.from(r.side.image.split(',')[1],'base64');
  const digest=data=>createHash('sha256').update(data).digest('hex');
  const f=digest(front),s=digest(side);
  assert.notEqual(f,s,p.id+' pose/view distinction');
  assert.ok(r.front.triangles>800&&r.front.triangles<50000,p.id+' triangle estimate '+r.front.triangles);
  if(saved.has(p.id))await Promise.all([writeFile(dir+'/'+p.id+'-front.png',front),writeFile(dir+'/'+p.id+'-side.png',side)]);
  reports.push({id:p.id,form:r.front.form,front:f,side:s,triangles:r.front.triangles});
  console.log(p.id,r.front.form,r.front.triangles);
 }
 assert.equal(new Set(reports.map(r=>r.front)).size,reports.length);
 assert.deepEqual(errors,[]);
 const report={pass:true,mode:'actual Chromium WebGL on built enemy Foundry, front neutral and side telegraph',count:reports.length,reports,errors};
 await writeFile(dir+'/native-foundry.json',JSON.stringify(report,null,2)+'\n');
}catch(e){
 await writeFile(dir+'/native-foundry.json',JSON.stringify({pass:false,reports,errors,failure:String(e)},null,2)+'\n');throw e;
}finally{await browser.close();}
