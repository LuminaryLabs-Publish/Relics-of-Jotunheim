import {chromium} from 'playwright';
import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const page=await b.newPage({viewport:{width:680,height:410}}),url=process.env.BASE_URL??'http://127.0.0.1:4173/',issues=[];
page.on('pageerror',e=>issues.push(String(e)));
page.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION|Framebuffer/.test(e.text()))issues.push(e.text());});
const rows=[];
try{
 for(const [name,query] of [['lighting-off','&volume=off'],['lighting-pass01','&lightPass=1'],['lighting-low','&volume=low'],['lighting-final','']]){
  await page.goto(url+'?expedition=0&capture=r9'+query,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:120000});
  await page.evaluate(()=>{r7WorldShot({eye:[4,2.15,-10],look:[10,1.55,-27]});});
  const image=await page.evaluate(()=>document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1]);
  const buff=Buffer.from(image,'base64');fs.writeFileSync('artifacts/r9/'+name+'.png',buff);
  const data=JSON.parse(await page.locator('aside').getAttribute('data-volume'));rows.push({name,sha256:createHash('sha256').update(buff).digest('hex'),...data});console.log(rows.at(-1));
 }
 assert.equal(new Set(rows.map(v=>v.sha256)).size,4);
 assert.ok(rows[3].shadows&&!rows[3].fallback);
 assert.ok(rows[2].integralWidth<rows[3].integralWidth);
 assert.deepEqual(issues,[]);
 fs.writeFileSync('artifacts/r9/volume-browser.json',JSON.stringify({pass:true,rows,issues},null,2));
}finally{console.log(issues);await b.close();}
