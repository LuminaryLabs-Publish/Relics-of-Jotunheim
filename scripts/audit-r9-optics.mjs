import {chromium} from 'playwright';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:540,height:340}}),issues=[],rows=[];p.on('pageerror',e=>issues.push(String(e)));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION/.test(e.text()))issues.push(e.text());});
try{
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:4190/')+'scripts/r9-volume-lab.html');await p.waitForFunction(()=>window.r9Lab);
 fs.mkdirSync('artifacts/r9/optics',{recursive:true});
 for(let i=1;i<=10;i++){
  await p.evaluate(n=>r9Lab(n),i);await p.waitForFunction(n=>+document.body.dataset.pass===n,i);
  const path='artifacts/r9/optics/pass-'+String(i).padStart(2,'0')+'.png';
  const png=await p.locator('canvas').screenshot({path});rows.push({pass:i,sha256:createHash('sha256').update(png).digest('hex'),stats:await p.evaluate(()=>window.opticsMetrics)});
 }
 assert.equal(new Set(rows.map(x=>x.sha256)).size,10);
 assert.deepEqual(issues,[]);fs.writeFileSync('artifacts/r9/optics.json',JSON.stringify({pass:true,rows,issues},null,2));console.log(rows.map(x=>x.pass));
}finally{console.log(issues);await b.close();}
