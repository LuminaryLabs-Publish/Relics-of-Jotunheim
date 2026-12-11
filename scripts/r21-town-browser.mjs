import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r21-town';
await mkdir(out,{recursive:true});const errors=[],outcomes={};
try{
 const p=await b.newPage({viewport:{width:960,height:570},reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|GL_INVALID/.test(m.text()))errors.push(m.text());});
 await p.goto(base+'?expedition=0&review=1&volume=low',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!window.rojReview,null,{timeout:180000});
 const town=p.locator('#settlement'),receipt=async()=>JSON.parse(await town.getAttribute('data-town'));
 const start=await receipt();
 assert.equal(await town.getAttribute('data-residents'),'250');assert.equal(start.animated,250);assert.equal(start.sites,750);
 assert.ok(+await town.getAttribute('data-houses')>=8);assert.ok(start.drawGroups<=8);
 const key=async(key)=>p.evaluate(key=>{
  for(const type of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));return rojReview({seconds:.15});
 },key);
 await key('e');await key('3');await key('g');
 const step=async(seconds,look,render=false)=>p.evaluate(({seconds,look,render})=>rojReview({seconds,look,render}),{seconds,look,render});
 await step(.22,[0,.28],true);
 const afterMagic=await receipt();assert.ok(+Object.values(afterMagic.reactions).reduce((a,b)=>a+b,0)===246);
 const showNpc=await p.evaluate(()=>rojReview({seconds:.02,render:true}));
 assert.equal(showNpc.camp.active,'stormglass');
 await p.screenshot({path:out+'/Hearthward Town - Spawn and Spell.png',timeout:150000});
 await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true})));
 await step(2.7,[0,.25]);await p.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keyup',{key:'w',bubbles:true})));
 await step(.1,[-2.60,.26],true);
 const position=await p.locator('aside[data-position]').getAttribute('data-position');
 assert.ok(+position.split(',')[2]<-5);
 await p.screenshot({path:out+'/Hearthward Town - Looking Back.png',timeout:150000});
 const walkReceipt=await receipt();assert.notDeepEqual(start.reactions,walkReceipt.reactions);
 const r=await key('r');assert.ok(Math.hypot(r.position[0],r.position[2])<.15);
 assert.deepEqual(errors,[]);
 Object.assign(outcomes,{start,afterMagic,walkReceipt,position,reset:r.position,houses:Number(await town.getAttribute('data-houses'))});
 await writeFile(out+'/check.json',JSON.stringify({pass:true,outcomes,errors},null,2));
}catch(e){await writeFile(out+'/check.json',JSON.stringify({pass:false,error:String(e),errors},null,2));throw e;}
finally{await b.close();}
