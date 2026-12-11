import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {growthFixture} from '../src/character-kit/growth-fixture.js';
const base=process.env.BASE_URL??'http://127.0.0.1:43919/',out='artifacts/r19';
await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],fixture=growthFixture(),meta=[];
const p=await b.newPage({viewport:{width:980,height:760}});
const trace=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});};
trace(p);
try{
 await p.goto(base+'character-foundry.html?capture=1',{waitUntil:'commit'});
 await p.waitForFunction(()=>!!window.r17Shot);
 for(const row of fixture)for(const [view,angle] of [['front',0],['turn',.76]]){
  const info=await p.evaluate(args=>window.r17Shot(args),{input:row.recipe,view:'single',angle});
  assert.equal(info.roster[0].recipe.proportionModel,row.recipe.proportionModel);
  assert.equal(info.roster[0].joints,22);
  const name=row.id+'-'+view+'.png';
  await writeFile(out+'/'+name,Buffer.from(info.image.split(',')[1],'base64'));
  meta.push({name,height:info.roster[0].fit.height,proportion:info.roster[0].recipe.proportionModel});
 }
 await p.goto(base+'character-foundry.html',{waitUntil:'commit'});
 await p.waitForFunction(()=>document.querySelector('#proportionModel')?.value==='landmark-growth-v2');
 await p.locator('#solo').click();await p.locator('#proportionModel').selectOption('classic-v1');
 const recipe=async()=>JSON.parse(new URL(await p.locator('#play').getAttribute('href')).searchParams.get('character'));
 assert.equal((await recipe()).proportionModel,'classic-v1');
 await p.locator('#proportionModel').selectOption('landmark-growth-v2');
 await p.locator('#axis-trunkFill').fill('1.2');await p.locator('#axis-trunkFill').dispatchEvent('change');
 const selected=await recipe();assert.equal(selected.axes.trunkFill,1.2);
 const q=await b.newPage({viewport:{width:680,height:420}});trace(q);await q.clock.install();
 const play=new URL(await p.locator('#play').getAttribute('href'));play.searchParams.set('capture','r11');play.searchParams.set('captureHud','1');play.searchParams.set('volume','low');
 await q.goto(play.href,{waitUntil:'commit'});
 await q.waitForFunction(()=>!!document.querySelector('canvas')?.dataset.character&&document.querySelector('aside[data-position]'));
 assert.equal(await q.locator('canvas').first().evaluate(c=>JSON.parse(c.dataset.character).proportionModel),'landmark-growth-v2');
 await q.keyboard.down('w');for(let i=0;i<10;i++)await q.clock.fastForward(100);await q.keyboard.up('w');
 const coords=await q.locator('aside[data-position]').evaluate(a=>a.dataset.position.split(',').map(Number));assert.ok(Math.abs(coords[2])>.2);
 await q.keyboard.down('r');await q.clock.fastForward(350);await q.keyboard.up('r');
 const back=await q.locator('aside[data-position]').evaluate(a=>a.dataset.position.split(',').map(Number));assert.ok(Math.abs(back[2])<.1);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/browser-growth.json',JSON.stringify({pass:true,meta,play:{coords,back,recipe:selected},errors},null,2)+'\n');
}catch(e){await writeFile(out+'/browser-growth.json',JSON.stringify({pass:false,meta,errors,failure:String(e)},null,2));throw e;}finally{await b.close();}
