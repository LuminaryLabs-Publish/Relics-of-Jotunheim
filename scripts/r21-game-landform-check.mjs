import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL??'http://127.0.0.1:43512/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const p=await browser.newPage({viewport:{width:576,height:324}}),errors=[],receipts=[];
p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
p.on('console',e=>{if(e.type()==='error')console.error(e.text());});
try{
 const views=[
  ['camp skyline',0,[-.41,3.70,8.85],[.95,1.55,-9]],
  ['Highlands approach',1,[20,7,-221],[18,1.5,-250]],
 ];
 for(const [label,expedition,eye,look] of views)for(const pass of [0,3]){
  await p.goto(base+'?expedition='+expedition+'&capture=r14&volume=low&landformEdge=anchored&landforms='+pass,{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForFunction(()=>typeof r7WorldShot==='function',{},{timeout:120000});
  const url=await p.evaluate(({eye,look})=>{
   r7WorldShot({eye,look,time:18,delta:0.016666667});return document.querySelector('canvas').toDataURL('image/png');
  },{eye,look});
  const bytes=Buffer.from(url.split(',')[1],'base64'),file=label.replace(' ','-')+'-game-'+pass+'.png';
  assert.ok(bytes.length>20000);await writeFile('artifacts/r21-landforms/'+file,bytes);
  receipts.push({label,expedition,eye,look,pass,file,bytes:bytes.length});
 }
 assert.deepEqual(errors,[]);await writeFile('artifacts/r21-landforms/in-game-review.json',JSON.stringify({screens:receipts,errors},null,2)+'\n');
}finally{await browser.close();}
