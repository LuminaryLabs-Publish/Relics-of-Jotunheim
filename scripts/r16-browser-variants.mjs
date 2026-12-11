import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.BASE_URL??'http://127.0.0.1:43605/';
const out=process.env.R16_OUTPUT??'artifacts/r16/browser';
const count=Number(process.env.R16_VIEW_COUNT??100);await mkdir(out+'/brine',{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const faults=[],report={brine:[],roster:[],seededPlay:null};
const trace=p=>{p.on('pageerror',e=>faults.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))faults.push(r.status()+' '+r.url());});};
const digest=b=>createHash('sha256').update(b).digest('hex');
let page;
try{
 page=await b.newPage({viewport:{width:220,height:180}});trace(page);
 await page.goto(base+'enemy-foundry.html?capture=1&reel=1&reelFast=1&model=brine-crawler',{waitUntil:'commit'});
 await page.waitForFunction(()=>!!window.rojFoundryShot,null,{timeout:60000});
 for(let i=1;i<=count;i++){
  const a=await page.evaluate(seed=>window.rojFoundryShot({id:'brine-crawler',seed,yaw:2.45,time:.72}),i);
  const buf=Buffer.from(a.image.split(',')[1],'base64');assert.equal(a.seed,i);assert.equal(a.art,'r15-brine-pbr');
  const h=digest(buf);
  await writeFile(out+'/brine/'+String(i).padStart(3,'0')+'.png',buf);
  report.brine.push({seed:i,hash:h});
 }
 assert.equal(new Set(report.brine.map(s=>s.hash)).size,count);
 console.log(count+' Brine views');
 await page.setViewportSize({width:690,height:450});
 for(const [id,seed] of [['brine-crawler',23],['brine-crawler',91],['fir-ghost',19],['antler-harrow',23],['bench-wall',42],['quarry-cantor',31],['sky-veil',58]]){
  const a=await page.evaluate(([id,seed])=>[window.rojFoundryShot({id,seed:0,yaw:2.46,time:.72}),window.rojFoundryShot({id,seed,yaw:2.46,time:.72}),window.rojFoundryShot({id,seed,yaw:1.84,pose:true,speed:1.4,progress:.78,time:.63})],[id,seed]);
  const ids=a.map(s=>digest(Buffer.from(s.image.split(',')[1],'base64')));
  assert.equal(new Set(ids).size,3,id);
  for(const [k,p] of a.entries())await writeFile(out+'/'+id+'-'+seed+'-'+k+'.png',Buffer.from(p.image.split(',')[1],'base64'));
  report.roster.push({id,seed,ids});
 }
 await page.close();
 // The actual production hunt, not just a generated preview. The UI challenge
 // is intentionally used to avoid keyboard timing differences in capture mode.
 page=await b.newPage({viewport:{width:840,height:500}});trace(page);await page.clock.install();
 await page.goto(base+'?expedition=4&modelSeed=23&capture=r11&captureHud=1&volume=low',{waitUntil:'commit'});
 await page.waitForFunction(()=>document.querySelector('canvas')?.dataset.modelSeed==='23'&&document.querySelector('#roj-hunt')?.dataset.hunt);
 await page.getByRole('button',{name:'Challenge · J'}).click();
 for(let i=0;i<20;i++){
  await page.clock.fastForward(100);
  const state=await page.locator('#roj-hunt').evaluate(e=>({art:e.dataset.art,state:JSON.parse(e.dataset.hunt),at:e.dataset.target}));
  if(!state.art)continue;
  assert.equal(state.state[0],'brine-crawler');assert.equal(state.state[1],'active');report.seededPlay={seed:23,playerModel:true,...state};break;
 }
 assert.ok(report.seededPlay);
 const [x,z]=report.seededPlay.at.split(',').map(Number);
 await page.evaluate(([x,z])=>{
  window.r7WorldShot({eye:[x+2.4,1.60,z+2.65],look:[x,.66,z]});
  for(const s of ['#roj-hunt','#roj-field-enemies','aside'])document.querySelector(s)?.style.setProperty('visibility','hidden');
  const status=document.querySelector('#roj-status');if(status?.parentElement)status.parentElement.style.visibility='hidden';
 },[x,z]);
 await page.screenshot({path:out+'/live-seed-23.png'});
 // Real restart clears the hunt and retains the optional chosen player look.
 await page.keyboard.down('r');await page.clock.fastForward(350);await page.keyboard.up('r');
 assert.equal(await page.locator('#roj-hunt').evaluate(e=>JSON.parse(e.dataset.hunt)[1]),'ready');
 assert.equal(await page.locator('canvas').first().evaluate(e=>e.dataset.modelSeed),'23');
 assert.deepEqual(faults,[]);await writeFile(out+'/browser-receipt.json',JSON.stringify({pass:true,...report,faults},null,2)+'\n');
}catch(error){await writeFile(out+'/browser-receipt.json',JSON.stringify({pass:false,...report,faults,failure:String(error)},null,2));throw error;}finally{await b.close();}
