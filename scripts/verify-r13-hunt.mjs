import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const dir='artifacts/r13-hunt';await mkdir(dir,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:570,height:360}}),errors=[],events=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',e=>{if(e.type()==='error'&&/webgl|shader|three/i.test(e.text()))errors.push(e.text());});
const read=()=>p.evaluate(()=>({hunt:JSON.parse(document.querySelector('#roj-hunt').dataset.hunt),position:document.querySelector('aside[data-position]')?.dataset.position?.split(',').map(Number),line:document.querySelector('#roj-hunt [aria-live]').textContent,stamina:document.querySelector('#roj-stamina').textContent,target:document.querySelector('#roj-hunt').dataset.target?.split(',').map(Number)}));
async function step(n=1){for(let i=0;i<n;i++)await p.clock.fastForward(96);return read();}
async function until(f,n=100){let s=await read();for(let i=0;i<n&&!f(s);i++)s=await step();assert.ok(f(s),JSON.stringify(s));return s;}
async function variant(id){
 const value=await p.locator('#roj-hunt select option').evaluateAll((options,name)=>options.find(x=>x.textContent===name)?.value,id);
 assert.ok(value,id);await p.locator('#roj-hunt select').selectOption(value);
}
try{
 await p.clock.install();
 const url=new URL('?expedition=0&volume=low&capture=r13&captureHud=1',process.env.BASE_URL??'http://127.0.0.1:4173/').href;
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.locator('#roj-hunt').waitFor({state:'visible',timeout:35000});
 await step(4);
 await variant('Hearth Votary');
 await p.keyboard.press('j');
 events.push(await until(s=>s.hunt[1]==='active'));console.log('hunt entered');
 // Advance briefly into contact. Approach-type rival closes the remaining gap.
 await p.keyboard.down('w');await step(9);await p.keyboard.up('w');
 await p.keyboard.down('q');events.push(await until(s=>/Blocked/.test(s.line)||s.hunt[4]<100,75));await p.keyboard.up('q');
 let n=0;
 while((await read()).hunt[1]==='active'&&n++<7){
  const hp=(await read()).hunt[3];
  await p.keyboard.press('f');
  let s=await until(s=>s.hunt[3]<hp||s.hunt[1]!=='active',36);
  events.push(s);
  await step(8);
 }
 console.log('combat steps',events.length);const won=await read();assert.equal(won.hunt[1],'victory');
 await p.keyboard.press('e');events.push(await until(s=>s.hunt[5]===1&&s.hunt[7]));
 await p.keyboard.press('r');events.push(await until(s=>s.hunt[1]==='ready'&&s.hunt[5]===1&&Math.hypot(s.position[0],s.position[2])<.3));
 console.log('reset preserves trophy');await p.reload({waitUntil:'domcontentloaded'});
 await p.locator('#roj-hunt').waitFor({state:'visible',timeout:35000});assert.equal((await read()).hunt[5],1);
 await variant('Candle Reeve');await p.keyboard.press('j');await until(s=>s.hunt[0]==='candle-reeve'&&s.hunt[1]==='active');
 await p.keyboard.down('w');await step(5);await p.keyboard.up('w');
 const windup=await until(s=>s.hunt[2]==='windup',85);events.push(windup);
 await p.keyboard.press('g');events.push(await until(s=>s.hunt[2]==='recovery'&&s.line.includes('Opening'),14));
 await p.keyboard.press('r');events.push(await until(s=>s.hunt[1]==='ready'&&s.hunt[5]===1));
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/browser.json',JSON.stringify({pass:true,route:'real browser keyboard and UI; stepped clock; no injected combat state',events,errors},null,2)+'\n');
 console.log(events);
}catch(e){
 await writeFile(dir+'/browser.json',JSON.stringify({pass:false,error:String(e),state:await read().catch(()=>null),events,errors},null,2)+'\n');
 throw e;
}finally{await b.close();}
