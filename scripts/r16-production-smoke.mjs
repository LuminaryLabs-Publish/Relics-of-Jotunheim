import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {splitGlb} from './r16-export-brine.mjs';
const base=process.env.BASE_URL??'http://127.0.0.1:43608/',dir='artifacts/r16/smoke';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const faults=[],receipt={};
const p=await browser.newPage({viewport:{width:850,height:570},acceptDownloads:true});
p.on('pageerror',e=>faults.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))faults.push(r.status()+' '+r.url());});
async function download(selector){
 const file=p.waitForEvent('download',{timeout:45000});await p.locator(selector).click();
 const f=await file,out=dir+'/'+f.suggestedFilename();await f.saveAs(out);return {out,...splitGlb(await readFile(out))};
}
try{
 await p.goto(base+'enemy-foundry.html?model=brine-crawler',{waitUntil:'commit'});
 await p.waitForFunction(()=>document.querySelector('#viewport')?.dataset.profile==='brine-crawler',null,{timeout:60000});
 await p.locator('#variant-seed').fill('42');await p.locator('#set-seed').click();
 assert.match(p.url(),/modelSeed=42/);assert.match(await p.locator('#variant-play').getAttribute('href'),/expedition=4&modelSeed=42/);
 let e=await download('#export-rival');assert.equal(e.json.skins[0].joints.length,18);
 const m=e.json.materials.find(m=>m.name.startsWith('Tidal hide'));
 assert.ok(m.normalTexture&&m.occlusionTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture&&m.pbrMetallicRoughness.baseColorTexture);
 receipt.exportedRival={path:e.out,skinJoints:e.json.skins[0].joints.length,meshes:e.json.meshes.length};
 await p.goto(base+'scripts/r16-player-lab.html',{waitUntil:'commit'});await p.waitForFunction(()=>!!window.r16PlayerShot);
 await p.locator('#playerSeed').fill('42');await p.locator('#buildPlayer').click();
 const d=await p.evaluate(()=>window.r16PlayerShot(.35,'run').models);
 assert.equal(d.length,1);assert.equal(d[0].seed,42);assert.equal(d[0].joints,22);receipt.player=d[0];
 await p.goto(base+'r16-environment.html',{waitUntil:'commit'});await p.locator('#family').selectOption('waystone');
 await p.locator('#rawSeed').fill('42');await p.locator('#rawSeed').press('Tab');e=await download('#export');assert.equal(e.json.meshes.length,4);
 receipt.exportedWorld={path:e.out,meshes:e.json.meshes.length};
 assert.deepEqual(faults,[]);await writeFile(dir+'/receipt.json',JSON.stringify({pass:true,...receipt,faults},null,2)+'\n');console.log(receipt);
}catch(error){await writeFile(dir+'/receipt.json',JSON.stringify({pass:false,...receipt,faults,error:String(error)},null,2));throw error;}
finally{await browser.close();}
