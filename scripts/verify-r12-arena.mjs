import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const base=new URL(process.env.BASE_URL??'http://127.0.0.1:43219/');
const artifact='artifacts/r12-player';
await mkdir(artifact,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:[
 '--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'
]});
const context=await browser.newContext({viewport:{width:352,height:216}});
const page=await context.newPage();
const errors=[],events=[];
const stepped=process.env.ROJ_ARENA_CLOCK==='1';
const trial=stepped?'stepped browser clock with real keyboard':'wall-clock browser with real keyboard';
if(stepped)await page.clock.install();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('Failed to load resource: the server responded with a status of 404'))errors.push(e.text());});
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
const combat=page.locator('#roj-combat'),stamina=page.locator('#roj-stamina');
async function waitText(selector,regex,ms){
 const arg={selector,regex};
 const matches=({selector,regex})=>new RegExp(regex).test(document.querySelector(selector)?.textContent||'');
 if(!stepped)return page.waitForFunction(matches,arg,{timeout:ms});
 for(let step=0;step<Math.ceil(ms/100);step++){
  if(await page.evaluate(matches,arg))return;
  await page.clock.fastForward(100);
 }
 throw Error('Simulated time out waiting for '+selector+': '+regex);
}
const waitCombat=(regex,ms=9000)=>waitText('#roj-combat',regex,ms);
try{
 await page.goto(base.href,{waitUntil:'domcontentloaded',timeout:45000});
 await waitText('#roj-status','procedural gait',30000);
 assert.equal(await page.locator('canvas').count(),1);
 // Close toward the rival with normal movement. A health change positively
 // confirms an active enemy strike even when software frame timing is slow.
 await page.keyboard.down('w');await page.keyboard.down('a');
 try{await waitCombat('Health (?!100)[0-9]+ / 100',50000);}
 finally{await page.keyboard.up('a');await page.keyboard.up('w');}
 events.push({step:'rival in range',combat:await combat.textContent()});
 for(const [i,hp] of [76,52,28,4,0].entries()){
  // Wait for actual simulation feedback rather than assuming desktop frame
  // timing on software rendering. Inputs remain real browser keyboard events.
  await page.keyboard.press('f');
  await waitCombat(hp?`Rival ${hp} / 100`:'RIVAL DEFEATED',18000);
  const label=await combat.textContent();
  events.push({step:'strike '+(i+1),label,stamina:await stamina.textContent()});
  console.log(events.at(-1));
  if(hp)await waitText('#roj-status','Action: idle ·',18000);
 }
 assert.match(await combat.textContent(),/RIVAL DEFEATED/);
 await page.keyboard.press('e');
 await waitCombat('RELIC SECURED');
 events.push({step:'relic collected',combat:await combat.textContent()});
 await page.keyboard.press('r');
 await waitCombat('Health 100 / 100 · Rival 100 / 100');
 assert.equal(await stamina.textContent(),'Stamina 100 / 100');
 events.push({step:'restart',combat:await combat.textContent(),stamina:await stamina.textContent()});
 assert.deepEqual(errors,[]);
 const report={pass:true,url:base.href,trial,route:'actual browser keyboard; no teleport or injected combat state',events,errors};
 await writeFile(artifact+'/arena-browser.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}catch(e){
 const report={pass:false,url:base.href,trial,events,errors,failure:String(e),combat:await combat.textContent({timeout:1500}).catch(()=>null)};
 await writeFile(artifact+'/arena-browser.json',JSON.stringify(report,null,2)+'\n');console.error(report);process.exitCode=1;
}finally{await browser.close();}
