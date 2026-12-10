import { chromium } from 'playwright';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.env.ROJ_ARTIFACT_DIR||'artifacts/expedition-r4',url=process.env.ROJ_PREVIEW_URL||'http://127.0.0.1:4173/';
const data=JSON.parse(readFileSync('public/expedition/content.json'));
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const result={regions:[],shaderErrors:[],pageErrors:[],baseArena:false};
try{
 const p=await b.newPage({viewport:{width:1152,height:720}});
 p.on('pageerror',e=>result.pageErrors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/shader|WebGLProgram|THREE\./i.test(e.text()))result.shaderErrors.push(e.text());});
 const hud=p.locator('aside[data-position]');
 const ready=async index=>{
  await p.waitForFunction(name=>document.querySelector('aside')?.dataset.lighting===name&&!!document.querySelector('aside')?.dataset.position,data.regions[index].lighting.label,{timeout:25000});
  await p.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''));
  assert.equal(await hud.getAttribute('data-surface'),'grass-stone-pbr-r4');
  const grasses=JSON.parse(await hud.getAttribute('data-grasses'));assert.equal(Object.keys(grasses).length,3);assert.equal(Object.values(grasses).reduce((x,y)=>x+y),1380);
  result.regions.push({id:data.regions[index].id,grasses});
 };
 const read=()=>hud.first().evaluate(e=>[...e.dataset.position.split(',').map(Number),+e.dataset.collected]);
 const go=async (target,dist=2.1)=>{
  let active=new Set(),t=Date.now();await p.keyboard.down('Shift');
  try{for(;;){
   const [x,,z]=await read(),dx=target.x-x,dz=target.z-z;if(Math.hypot(dx,dz)<dist)return;
   if(Date.now()-t>110000)throw Error('Could not reach '+JSON.stringify(target)+' from '+[x,z]);
   const next=new Set();if(Math.abs(dx)>.65&&Math.abs(dx)>.31*Math.abs(dz))next.add(dx>0?'d':'a');
   if(Math.abs(dz)>.65&&Math.abs(dz)>.31*Math.abs(dx))next.add(dz>0?'s':'w');
   for(const key of active)if(!next.has(key))await p.keyboard.up(key);
   for(const key of next)if(!active.has(key))await p.keyboard.down(key);
   active=next;await p.waitForTimeout(112);
  }}finally{for(const key of active)await p.keyboard.up(key);await p.keyboard.up('Shift');}
 };
 await p.goto(url);await p.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''));
 assert.equal(await p.locator('canvas').count(),1);assert.equal(await hud.count(),0);result.baseArena=true;
 await p.goto(url+'?expedition=0');await ready(0);
 await p.screenshot({path:root+'/Hall - Grass and Blended Trails.png'});
 const r=data.regions[0],rock=r.props.filter(x=>['boulder','basalt','standing-stone'].includes(x.kind)&&x.z<-8&&Math.abs(x.x)<25).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];
 assert.ok(rock);
 await go({x:rock.x,z:rock.z+4.5});
 await p.mouse.move(600,410);await p.mouse.wheel(0,-450);await p.waitForTimeout(500);
 await p.screenshot({path:root+'/Hall - Rock Material Closeup.png'});
 await go(r.sites[0]);await p.keyboard.press('e');
 await p.waitForFunction(()=>+document.querySelector('aside[data-position]').dataset.collected===1,null,{timeout:15000});
 result.normalControlsClaim=true;result.reached=(await read()).slice(0,3);
 await p.getByLabel('Expedition region').selectOption('4');await ready(4);
 await p.screenshot({path:root+'/Coast - Grass and Stone.png'});
 assert.deepEqual(result.shaderErrors,[]);assert.deepEqual(result.pageErrors,[]);result.pass=true;
}finally{await b.close();writeFileSync(root+'/browser.json',JSON.stringify(result,null,2));console.log(result);}
