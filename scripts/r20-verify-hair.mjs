import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {MAIN_CHARACTER} from '../src/character-kit/main-character.js';
const base=process.env.BASE_URL??'http://127.0.0.1:43620/',out='artifacts/r20/hair-proof';
await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:820,height:670}}),errors=[],shots=[];
p.on('pageerror',e=>errors.push(String(e)));
try{
 await p.goto(base+'character-foundry.html?capture=1',{waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForFunction(()=>!!window.r17Shot,null,{timeout:120000});
 const input={...MAIN_CHARACTER,hairColor:'auburn',hair:'waves'};
 for(const [label,hair,seed,angle] of [
  ['Crop','crop',93,.37],['Close curls','close-curls',93,.53],['Waves A','waves',93,1.15],['Waves B','waves',153,1.15],
  ['Braid','braid',93,2.12],['Topknot','topknot',93,1.36],
 ]){
  const answer=await p.evaluate(({input,angle})=>r17Shot({input,angle,view:'head',jpeg:true}),{input:{...input,hair,seed},angle});
  assert.equal(answer.roster[0].recipe.hair,hair);assert.equal(answer.roster[0].recipe.seed,seed);assert.equal(answer.roster[0].joints,22);
  const path=out+'/'+label.replace(/ /g,'-')+'.jpg';await writeFile(path,Buffer.from(answer.image.split(',')[1],'base64'));shots.push({path,hair,seed,angle});
 }
 const density=p.locator('#hair-axis-density');await p.locator('#hairControls summary').click();
 await density.focus();await density.press('End');await density.dispatchEvent('change');
 const payload=await p.locator('#play').evaluate(el=>JSON.parse(new URL(el.href).searchParams.get('character')));
 assert.equal(payload.hairAxes.density,1.55);
 await p.locator('#reset-hair-axes').dispatchEvent('click');
 const clean=await p.locator('#play').evaluate(el=>JSON.parse(new URL(el.href).searchParams.get('character')));
 assert.equal(clean.hairAxes,undefined);
 assert.deepEqual(errors,[]);await writeFile(out+'/browser.json',JSON.stringify({pass:true,shots,creator:{densityOverride:1.55,reset:true},errors},null,2)+'\n');
}finally{await b.close();}
