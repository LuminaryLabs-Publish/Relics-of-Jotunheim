import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const base=process.env.BASE_URL??'http://127.0.0.1:43718/',out='artifacts/r17';
await mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],results={portraits:[]};
const p=await browser.newPage({viewport:{width:1380,height:850},acceptDownloads:true});
const trace=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});};
trace(p);
async function shot(name,args){
 const u=await p.evaluate(o=>window.r17Shot(o),args),buf=Buffer.from(u.image.split(',')[1],'base64');
 await writeFile(out+'/'+name+'.png',buf);return {sha:createHash('sha256').update(buf).digest('hex'),roster:u.roster};
}
try{
 await p.goto(base+'character-foundry.html?capture=1',{waitUntil:'commit'});
 await p.waitForFunction(()=>!!window.r17Shot,null,{timeout:60000});
 const line=await shot('Character Kit - Eight Lineages',{view:'lineup',angle:.01});
 assert.equal(line.roster.length,8);results.lineup=line.roster.map(x=>[x.recipe.lineage,x.recipe.axes.height,x.joints]);
 const people=await shot('Character Kit - Seven Human Builds',{input:{lineage:'human',seed:29},view:'builds',angle:.06});
 assert.equal(people.roster.length,7);assert.equal(new Set(people.roster.map(x=>x.recipe.skin)).size,7);
 assert.equal(new Set(people.roster.map(x=>x.recipe.build)).size,7);results.humanBuilds=people.roster.map(x=>[x.recipe.build,x.recipe.skin,x.recipe.axes.height]);
 for(const [i,lineage] of ['human','elf','dwarf','giant','orc','troll','halfling','draugr'].entries()){
  const u=await shot('portrait-'+lineage,{input:{lineage,seed:23+i*17,skin:['deep','fair','copper','olive','moss','slate','brown','ashen'][i],hair:['close-curls','braid','waves','bald','crop','shorn','topknot','waves'][i],build:['athletic','lean','broad','straight','full','soft','compact','lean'][i]},view:'head',angle:.34});
  assert.equal(u.roster[0].recipe.lineage,lineage);results.portraits.push({lineage,hash:u.sha});
 }
 assert.equal(new Set(results.portraits.map(x=>x.hash)).size,8);
 const sameA=await shot('human-frame-lean',{input:{lineage:'human',seed:45,skin:'brown',hair:'braid',build:'lean',axes:{height:1.56,jaw:.79,nose:1.17}},view:'single',angle:.30});
 const sameB=await shot('human-frame-full',{input:{lineage:'human',seed:45,skin:'brown',hair:'braid',build:'full',axes:{height:2.02,jaw:1.23,nose:.75}},view:'single',angle:.30});
 assert.notEqual(sameA.sha,sameB.sha);
 // The visible UI is exercised in a normal browser instance without capture hooks.
 await p.goto(base+'character-foundry.html',{waitUntil:'commit'});await p.waitForFunction(()=>document.querySelector('#status')?.textContent?.includes('Eight biped'));
 await p.locator('#lineage').selectOption('elf');await p.locator('#build').selectOption('full');
 await p.locator('#skin').selectOption('ebony');await p.locator('#hair').selectOption('braid');
 await p.locator('#axis-height').fill('1.72');await p.locator('#axis-height').dispatchEvent('change');
 const readRecipe=async()=>JSON.parse(new URL(await p.locator('#play').getAttribute('href')).searchParams.get('character'));
 const selected=await readRecipe();assert.equal(selected.lineage,'elf');assert.equal(selected.skin,'ebony');assert.equal(selected.hair,'braid');assert.equal(selected.axes.height,1.72);
 let pending=p.waitForEvent('download',{timeout:30000});await p.locator('#exportRecipe').click();let download=await pending;
 const recipePath=out+'/elf-seed-29.json';await download.saveAs(recipePath);assert.deepEqual(JSON.parse(await readFile(recipePath,'utf8')),selected);
 pending=p.waitForEvent('download',{timeout:60000});await p.locator('#exportModel').click();download=await pending;
 const glb=out+'/elf-seed-29.glb';await download.saveAs(glb);const bytes=await readFile(glb);assert.equal(bytes.subarray(0,4).toString(),'glTF');
 const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 assert.equal(json.skins[0].joints.length,22);assert.deepEqual(json.animations.map(x=>x.name),['Idle','Walk','Run']);
 assert.ok(json.meshes.some(m=>m.primitives.some(p=>p.attributes.WEIGHTS_0!==undefined)));
 await p.locator('#skin').selectOption('fair');await p.locator('#recipeFile').setInputFiles(recipePath);await p.waitForFunction(()=>document.querySelector('#notice')?.textContent==='Recipe loaded.');assert.deepEqual(await readRecipe(),selected);
 results.export={file:glb,bytes:bytes.length,joints:22,clips:json.animations.map(x=>x.name),recipeRoundTrip:true};
 const q=await browser.newPage({viewport:{width:880,height:510}});trace(q);await q.clock.install();
 const href=new URL(await p.locator('#play').getAttribute('href'));href.searchParams.set('capture','r11');href.searchParams.set('captureHud','1');href.searchParams.set('volume','low');
 await q.goto(href.href,{waitUntil:'commit'});await q.waitForFunction(()=>!!document.querySelector('canvas')?.dataset.character,null,{timeout:85000});
 assert.equal(await q.locator('canvas').first().evaluate(c=>JSON.parse(c.dataset.character).axes.height),1.72);
 await q.keyboard.down('w');for(let i=0;i<12;i++)await q.clock.fastForward(100);await q.keyboard.up('w');
 await q.waitForFunction(()=>document.querySelector('aside[data-position]')?.dataset.position, null,{timeout:80000});
 const traveled=await q.locator('aside[data-position]').evaluate(a=>a.dataset.position.split(',').map(Number));
 assert.ok(Math.abs(traveled[2])>.07,JSON.stringify(traveled));
 await q.keyboard.down('r');await q.clock.fastForward(350);await q.keyboard.up('r');
 const back=await q.locator('aside[data-position]').evaluate(a=>a.dataset.position.split(',').map(Number));
 assert.ok(Math.abs(back[2])<.1,JSON.stringify(back));results.play={loaded:selected.lineage,height:selected.axes.height,traveled,back};
 assert.deepEqual(errors,[]);await writeFile(out+'/browser-qa.json',JSON.stringify({pass:true,...results,errors},null,2)+'\n');
}catch(error){await writeFile(out+'/browser-qa.json',JSON.stringify({pass:false,...results,errors,failure:String(error)},null,2));throw error;}
finally{await browser.close();}
