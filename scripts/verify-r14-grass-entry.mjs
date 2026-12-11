import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const out='artifacts/r14-grass',base=process.env.BASE_URL??'http://127.0.0.1:43246/';
await fs.mkdir(out,{recursive:true});
const launched=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const errors=[];
try{
 const p=await launched.newPage({viewport:{width:640,height:380}});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))errors.push(e.text());});
 await p.goto(base+'?expedition=0&capture=r14&r14Pass=5&volume=low',{waitUntil:'commit'});
 await p.waitForFunction(()=>typeof r7WorldShot==='function',null,{timeout:80000});
 const shots=[['game-trail-grass-close',{eye:[1.8,.51,-11.4],look:[.15,.3,-14.1],time:7.1}],
 ['game-grass-ground-midrange',{eye:[2.8,1.5,-11.6],look:[-.15,.44,-19.1],time:7.1}]];
 for(const [name,pose] of shots){
  const raw=await p.evaluate(p=>{r7WorldShot(p);return document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1];},pose);
  await fs.writeFile(out+'/'+name+'.png',Buffer.from(raw,'base64'));
 }
 const counts=JSON.parse(await p.locator('aside[data-grasses]').getAttribute('data-grasses'));
 assert.deepEqual(errors,[]);assert.equal(Object.values(counts).reduce((a,b)=>a+b),1380);
 await fs.writeFile(out+'/grass-entry.json',JSON.stringify({pass:true,counts,shots:shots.map(([name])=>name),errors},null,2));
 console.log(JSON.stringify({pass:true,counts,errors}));
}finally{await launched.close();}
