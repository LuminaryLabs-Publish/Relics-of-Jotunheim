import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {MAIN_CHARACTER} from '../src/character-kit/main-character.js';
import {resolveCharacterRecipe} from '../src/character-kit/recipe.js';
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r20';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const errors=[],report={}; const mark=x=>console.log(new Date().toISOString(),x);
function trace(p){p.on('pageerror',e=>{mark(String(e));errors.push(String(e));});p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});}
const p=await browser.newPage({viewport:{width:820,height:524}});trace(p);
const actor=async()=>p.locator('#app > canvas').evaluate(c=>JSON.parse(c.dataset.character));
const camp=p.locator('#settlement'),position=p.locator('aside[data-position]');
const pos=async()=>position.evaluate(x=>x.dataset.position.split(',').map(Number));
const step=seconds=>p.evaluate(seconds=>window.rojReview({seconds}),seconds);
const key=async(k)=>{await p.evaluate(k=>{for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key:k,bubbles:true}));},k);await step(.125);};
try{
 mark("launch game");await p.goto(base+'?volume=low&review=1',{waitUntil:'domcontentloaded'});
 await position.waitFor({timeout:120000});mark("game HUD loaded");await p.waitForFunction(()=>document.querySelector('#settlement')?.dataset.near==='skadi');
 assert.equal((await actor()).age,20);assert.equal(await camp.getAttribute('data-houses'),'3');assert.equal(await camp.getAttribute('data-residents'),'4');
 assert.equal(await p.locator('#app > canvas').getAttribute('data-motion-kit'),'adult-motion-v1');
 mark("capture game");await p.screenshot({path:out+'/Hearthward Camp.png',timeout:120000});
 const original=await pos(),seed=(await actor()).seed;
 mark("open creator");await p.locator('#character-creator').dispatchEvent('click');
 const creator=p.frameLocator('#character-menu iframe');
 await creator.locator('#age').fill('72');await creator.locator('#age').dispatchEvent('change');
 await creator.locator('#motion').selectOption('walk');
 await creator.locator('#applyCharacter').dispatchEvent('click');
 await p.locator('#character-menu').waitFor({state:'hidden',timeout:90000});
 assert.equal((await actor()).age,72);assert.equal((await actor()).seed,seed);assert.deepEqual(await pos(),original);
 mark("creator applied");await step(.12);const relics=[['1','waylight','trail'],['2','hearthseal','ring'],['3','stormglass','helix']];
 report.effects=[];
 for(const [button,id,shape] of relics){
  await key('e');assert.match(await camp.getAttribute('data-state'),/^talk:/);
  await key(button);assert.equal(await camp.getAttribute('data-state'),'bound:'+id);
  await key('g');assert.equal(await camp.getAttribute('data-effect'),shape);
  assert.equal(await camp.getAttribute('data-state'),'cast:'+id);
  if(shape==='trail')assert.ok(await position.getAttribute('data-home'));
  if(shape==='helix')assert.ok(await position.getAttribute('data-rune-echo'));
  report.effects.push({id,shape});
 }
 await p.evaluate(()=>window.rojReview({seconds:0,render:true}));mark("capture game");await p.screenshot({path:out+'/Stormglass cast.png',timeout:120000});
 await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true})));await step(1.7);await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{key:'w',bubbles:true})));await step(.1);
 const walked=await pos();assert.ok(walked[2]<-2,JSON.stringify(walked));
 await key('r');const returned=await pos();assert.ok(Math.hypot(returned[0],returned[2])<.12);
 await p.reload({waitUntil:'domcontentloaded'});await position.waitFor({timeout:120000});
 assert.equal((await actor()).age,72);assert.equal(await camp.getAttribute('data-active'),'stormglass');
 assert.deepEqual(JSON.parse(await camp.getAttribute('data-owned')),relics.map(x=>x[1]));
 report.entry={original,walked,returned,age:72,persisted:true,chapter:'Hymir’s Hall'};
 mark("game passed, capture foundry");const art=await browser.newPage({viewport:{width:1020,height:732}});trace(art);
 await art.goto(base+'character-foundry.html?capture=1',{waitUntil:'domcontentloaded'});
 await art.waitForFunction(()=>!!window.r17Shot,null,{timeout:120000});
 for(const age of [20,40,58,72,90]){
  const input=resolveCharacterRecipe({...MAIN_CHARACTER,age});
  for(const [id,view,angle] of [['Front','single',0],['Turn','single',.78],['Face','head',.28]]){
   const result=await art.evaluate(args=>window.r17Shot(args),{input,view,angle,motion:'idle'});
   assert.equal(result.roster[0].recipe.age,age);assert.equal(result.roster[0].joints,22);
   await writeFile(out+'/age-'+age+'-'+id+'.png',Buffer.from(result.image.split(',')[1],'base64'));
  }
 }
 await art.goto(base+'?arena=1&volume=low',{waitUntil:'domcontentloaded'});
 await art.locator('#roj-combat').waitFor({state:'visible'});assert.equal(await art.locator('#settlement').count(),0);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/browser.json',JSON.stringify({pass:true,...report,errors},null,2)+'\n');
}catch(e){await writeFile(out+'/browser.json',JSON.stringify({pass:false,report,errors,failure:String(e)},null,2));throw e;}
finally{await browser.close();}
