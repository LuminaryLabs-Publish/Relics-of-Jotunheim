import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.BASE_URL??'http://127.0.0.1:43272/',out=process.env.REVIEW_OUT??'artifacts/r12/environment';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await browser.newPage({viewport:{width:640,height:384}}),errors=[],samples=[];
p.on('pageerror',e=>errors.push(String(e)));
p.on('console',e=>{if(e.type()==='error'&&!/404/i.test(e.text())||/gl_invalid|framebuffer incomplete|shader error/i.test(e.text()))errors.push(e.text());});
try{
 await p.goto(base+'?expedition=0&capture=r11&r11Pass=5',{waitUntil:'commit',timeout:100000});
 await p.waitForFunction(()=>typeof globalThis.r7WorldShot==='function',null,{timeout:125000});
 for(const [name,eye,look] of [
  ['hall-foliage',[-23,2.15,-20],[24,7.8,2]],
  ['forest-shoulder',[8,2,-20],[18,6,5]],
  ['rock-totem-and-stone',[16,2.4,18],[-8,2.0,-2]]
 ]){
  const frame=await p.evaluate(a=>{r7WorldShot(a);return document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1];},{eye,look,time:20});
  fs.writeFileSync(out+'/'+name+'.png',Buffer.from(frame,'base64'));
  const hud=p.locator('aside[data-render-pass]');
  const d=JSON.parse(await hud.getAttribute('data-render-pass'));
  assert(d.draws>0&&d.foliage.drawBatches>0);
  samples.push({name,eye,look,draws:d.draws,triangles:d.triangles,foliage:d.foliage});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/browser.json',JSON.stringify({pass:true,mode:'actual game canvas; programmatic camera; software WebGL; not FPS',samples,errors},null,2));
 console.log(JSON.stringify(samples));
}finally{
 console.log('render errors',errors);
 await browser.close();
}
