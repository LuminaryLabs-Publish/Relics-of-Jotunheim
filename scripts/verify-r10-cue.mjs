import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:620,height:360}}),err=[];p.on('pageerror',e=>err.push(String(e)));p.on('console',e=>{if(/GL_INVALID|INVALID_OPERATION/.test(e.text()))err.push(e.text());});
try{
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:4173/')+'?expedition=0&capture=r9',{waitUntil:'commit',timeout:120000});
 await p.waitForFunction(()=>!!document.querySelector('aside[data-position]'),null,{timeout:120000});
 const h=p.locator('aside[data-position]');assert.equal(await h.getAttribute('data-signs'),'3');
 await p.keyboard.down('Shift');await p.keyboard.down('w');
 try{await p.waitForFunction(()=>+document.querySelector('aside[data-position]').dataset.position.split(',')[2]<-5,null,{timeout:45000});}finally{await p.keyboard.up('w');await p.keyboard.up('Shift');}
 await p.keyboard.press('h');await p.waitForFunction(()=>!!document.querySelector('aside[data-position]').dataset.home);
 const nav=JSON.parse(await h.getAttribute('data-home'));assert.notEqual(nav.status,'arrived');
 const eye=[-1.5,2,-6],look=[nav.next.x,1.0,nav.next.z];
 const snap=async()=>p.evaluate(v=>{r7WorldShot(v);return document.querySelector('canvas').toDataURL('image/png');},{eye,look});
 const on=await snap();
 await p.keyboard.press('h');await p.waitForFunction(()=>!document.querySelector('aside[data-position]').dataset.home);
 const off=await snap();assert.notEqual(on,off);
 assert.deepEqual(err,[]);
 fs.writeFileSync('artifacts/r10/Homeward Cue.png',Buffer.from(on.split(',')[1],'base64'));
 fs.writeFileSync('artifacts/r10/cue-browser.json',JSON.stringify({pass:true,toggle:true,matchedCameraPixelsChange:true,nav,errors:err},null,2));
}finally{await b.close();}
