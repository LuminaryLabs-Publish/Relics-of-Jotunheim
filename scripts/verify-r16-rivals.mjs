// Exact Enemy Foundry page, with the preexisting canvas fixture camera.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const path=process.env.BASE_URL??'http://127.0.0.1:43196/';
const out=process.env.REVIEW_OUT??'artifacts/r16/rivals/browser';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const page=await browser.newPage({viewport:{width:660,height:416}}),errors=[],receipts=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',e=>{if(e.type()==='error'&&!e.location().url.includes('favicon')||/gl_invalid|framebuffer incomplete|shader error/i.test(e.text()))errors.push(e.text());});
try{
 await page.goto(path+'enemy-foundry.html?capture=1&reel=1&reelFast=1&model=hearth-votary',{waitUntil:'commit',timeout:90000});
 await page.waitForFunction(()=>typeof globalThis.rojFoundryShot==='function',null,{timeout:120000});
 for(const [id,form] of [['hearth-votary','human'],['scree-breaker','heavy'],['fir-ghost','beast'],['foam-hunter','beast'],['salt-priest','caster'],['sky-veil','spirit']]){
  const hashes=[];
  for(const [label,seed,yaw,pose] of [['original',0,Math.PI*.9,false],['seed1',1,Math.PI*.9,false],['seed33',33,Math.PI*.9,false],['seed33-profile',33,Math.PI*.49,true]]){
   const result=await page.evaluate(args=>rojFoundryShot(args),{id,seed,yaw,pose});
   const {image,...props}=result;
   assert.equal(result.seed,seed);
   assert.equal(result.form,form);
   assert(result.triangles>0);
   const png=Buffer.from(image.split(',')[1],'base64');
   assert(png.length>3500);
   const file=id+'-'+label+'.png',hash=createHash('sha256').update(png).digest('hex');
   fs.writeFileSync(out+'/'+file,png);hashes.push(hash);receipts.push({...props,label,file,hash});
  }
  assert.equal(new Set(hashes).size,4,id);
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/receipt.json',JSON.stringify({pass:true,entry:'Enemy Foundry, production browser build',renderer:'Chromium software WebGL',receipts,errors},null,2)+'\n');
 console.log(JSON.stringify({captures:receipts.length,errors}));
}finally{console.log('console errors',errors);await browser.close();}
