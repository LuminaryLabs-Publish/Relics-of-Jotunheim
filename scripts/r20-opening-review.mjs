import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {OPENING_SECONDS} from '../src/runtime/opening-kit.js';
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r20',fps=12;
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:817,height:480}}),errors=[],report={};
p.on('pageerror',e=>errors.push(String(e)));
let ff;
try{
 if(!process.env.OPENING_CAPTURE_ONLY){
 await p.goto(base+'?volume=low',{waitUntil:'domcontentloaded'});
 const facade=p.locator('#main-menu');
 await facade.waitFor({timeout:120000});assert.equal(await facade.getAttribute('data-mode'),'title');
 await p.screenshot({path:out+'/Relics Main Menu.png',timeout:120000});
 await p.locator('#title-character').dispatchEvent('click');
 await p.locator('#character-menu').waitFor({state:'visible'});
 await p.locator('#close-character-menu').dispatchEvent('click');
 await p.locator('#character-menu').waitFor({state:'hidden'});
 assert.equal(await facade.getAttribute('data-mode'),'title');
 await p.locator('#start-expedition').dispatchEvent('click');assert.equal(await facade.getAttribute('data-mode'),'opening');
 await p.locator('#skip-opening').dispatchEvent('click');
 assert.equal(await facade.getAttribute('data-mode'),'playing');
 await p.waitForFunction(()=>document.querySelector('aside[data-position]')?.dataset.position);
 const at=await p.locator('aside[data-position]').getAttribute('data-position');
 assert.equal(at,'0.000,0.000,0.000');
 assert.deepEqual(errors,[]);report.menu={title:true,creator:true,skipped:true,spawn:at};
 await writeFile(out+'/opening-menu-proof.json',JSON.stringify(report,null,2)+'\n');
 }else report.menu=JSON.parse(await readFile(out+'/opening-menu-proof.json','utf8')).menu;
 await p.setViewportSize({width:576,height:324});
 await p.goto(base+'?review=1&reviewBudget=1&expedition=0&volume=low',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!window.rojOpeningFrame,null,{timeout:120000});
 const file=out+'/Relics - Cinematic Opening.mp4';
 ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an',
  '-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-crf','22','-movflags','+faststart',file],{stdio:['pipe','inherit','inherit']});
 report.shots=[];
 for(let i=0;i<OPENING_SECONDS*fps;i++){
  const r=await p.evaluate(time=>{
   const key=rojOpeningFrame(time),canvas=document.querySelector('#app > canvas');
   const out=window.rojOpeningBuffer??=document.createElement('canvas');
   if(out.width!==canvas.width||out.height!==canvas.height){out.width=canvas.width;out.height=canvas.height;}
   const ctx=out.getContext('2d');ctx.drawImage(canvas,0,0);ctx.fillStyle='rgba(4,7,9,'+(key.fade*.9)+')';ctx.fillRect(0,0,out.width,out.height);
   return {key,jpeg:out.toDataURL('image/jpeg',.93).split(',')[1]};
  },i/fps);
  const bytes=Buffer.from(r.jpeg,'base64');assert.ok(bytes.length>2000);
  if(!ff.stdin.write(bytes))await once(ff.stdin,'drain');
  if([36,108,192].includes(i)){await writeFile(out+'/Opening - '+r.key.id+'.jpg',bytes);report.shots.push(r.key);}
 }
 ff.stdin.end();const [code]=await once(ff,'close');assert.equal(code,0);assert.deepEqual(errors,[]);
 await writeFile(out+'/opening-proof.json',JSON.stringify({pass:true,fps,seconds:OPENING_SECONDS,...report,errors},null,2)+'\n');
}finally{if(ff?.exitCode===null)ff.kill();await b.close();}
