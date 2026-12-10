import assert from 'node:assert/strict';
import {basename} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.ROJ_PREVIEW_URL||'http://127.0.0.1:4173/',root='artifacts/expedition-r3';
mkdirSync(root,{recursive:true});const data=JSON.parse(readFileSync('public/expedition/content.json'));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--no-sandbox']});
const errors=[], receipt={baseline:false,regions:[],spells:[],captures:[],objectiveModes:[],lighting:[],noInjectedState:true};
try{
 const baseline=await browser.newPage({viewport:{width:960,height:540}});
 baseline.on('pageerror',e=>errors.push(e.message));await baseline.goto(base);
 await baseline.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''),{timeout:20000});
 assert.equal(await baseline.locator('canvas').count(),1);
 const prev=await baseline.locator('#roj-status').textContent();
 await baseline.keyboard.down('w');
 await baseline.waitForFunction(()=>/Action: (walk|run)/i.test(document.querySelector('#roj-status')?.textContent||''));
 await baseline.keyboard.up('w');await baseline.keyboard.press('r');receipt.baseline=prev;await baseline.close();
 const ctx=await browser.newContext({viewport:{width:960,height:540},recordVideo:{dir:root,size:{width:960,height:540}}});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url())});
 const hud=p.locator('aside[data-position]');
 const ready=async()=>{await hud.first().waitFor({timeout:20000});await p.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''));};
 const read=()=>hud.first().evaluate(e=>[...e.dataset.position.split(',').map(Number),+e.dataset.collected,+e.dataset.effect]);
 const take=async name=>{await p.screenshot({path:root+'/'+name+'.png'});receipt.captures.push(name+'.png');};
 async function go(target,timeout=75000){
  let active=new Set();const started=Date.now();await p.keyboard.down('Shift');
  try{for(;;){
    let [x,y,z]=await read(),dx=target.x-x,dz=target.z-z;
    if(Math.hypot(dx,dz)<2.1)return;
    if(Date.now()-started>timeout)throw Error('Could not reach '+JSON.stringify(target)+' from '+[x,y,z]);
    const next=new Set();if(Math.abs(dx)>.65&&Math.abs(dx)>.32*Math.abs(dz))next.add(dx>0?'d':'a');
    if(Math.abs(dz)>.65&&Math.abs(dz)>.32*Math.abs(dx))next.add(dz>0?'s':'w');
    for(const k of active)if(!next.has(k))await p.keyboard.up(k);
    for(const k of next)if(!active.has(k))await p.keyboard.down(k);
    active=next;await p.waitForTimeout(115);
  }}finally{for(const k of active)await p.keyboard.up(k);await p.keyboard.up('Shift');}
 }
 async function cast(){const old=(await read())[4];await p.keyboard.press('g');
  await p.waitForFunction(old=>+document.querySelector('aside[data-position]').dataset.effect!==old,old);
  receipt.spells.push((await read())[4]);}
 const collect=async n=>p.waitForFunction(n=>+document.querySelector('aside[data-position]').dataset.collected===n,n,{timeout:20000});
 const ensureUnchanged=async n=>{await p.waitForTimeout(420);assert.equal((await read())[3],n);};
 const near=async mode=>p.waitForFunction(m=>document.querySelector('aside[data-position]').dataset.nearMode===m,mode,{timeout:10000});
 await p.goto(base+'?expedition=0');await ready();const begin=Date.now();
 receipt.lighting.push(await hud.first().getAttribute('data-lighting'));
 assert.equal(receipt.lighting[0],data.regions[0].lighting.label);
 await take('hall-sunrise'); await cast();await p.waitForTimeout(700);await take('relic-echo-r3');
 const [claim,attune,echo]=data.regions[0].sites;
 await go(claim);await near('claim');await p.keyboard.press('e');await collect(1);receipt.objectiveModes.push('tap claim');
 await go(attune);await near('attune');await p.keyboard.press('e');await ensureUnchanged(1);
 await p.keyboard.down('e');try{await collect(2);}finally{await p.keyboard.up('e');}
 receipt.objectiveModes.push('tap rejected; hold attuned');await take('attuned-seal');
 await go(echo);await near('echo');await p.keyboard.press('e');await ensureUnchanged(2);
 await cast();await p.keyboard.press('e');await collect(3);receipt.objectiveModes.push('E alone rejected; local G then E claimed');
 receipt.regions.push({id:data.regions[0].id,claim:3});
 const select=p.getByLabel('Expedition region');await select.selectOption('4');await ready();
 receipt.lighting.push(await hud.first().getAttribute('data-lighting'));assert.equal(receipt.lighting[1],data.regions[4].lighting.label);
 assert.notEqual(receipt.lighting[0],receipt.lighting[1]);await take('serpent-coast-after-squall');
 const before=(await read()).slice(0,3);await cast();await p.keyboard.down('w');await p.waitForTimeout(3750);await p.keyboard.up('w');
 assert.ok(Math.hypot((await read())[0]-before[0],(await read())[2]-before[2])>3);receipt.regions.push({id:data.regions[4].id,walked:true});
 await select.selectOption('0');await ready();await collect(3);receipt.saveReadback=true;
 await p.keyboard.press('r');await p.waitForFunction(()=>{let [x,,z]=document.querySelector('aside[data-position]').dataset.position.split(',').map(Number);return Math.hypot(x,z)<.25});receipt.restart=true;
 await take('hall-return');
 receipt.elapsedMs=Date.now()-begin;
 await ctx.close();receipt.video=basename(await p.video().path());
 assert.deepEqual(errors,[]);receipt.pass=true;
}finally{await browser.close();writeFileSync(root+'/browser.json',JSON.stringify({...receipt,errors},null,2));console.log(receipt,errors);}
