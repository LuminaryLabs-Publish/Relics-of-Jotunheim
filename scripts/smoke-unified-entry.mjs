import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:1000,height:620},reducedMotion:'reduce'});
const e=[];p.on('pageerror',x=>e.push(x.message));
try{
 await p.goto(process.env.BASE_URL+'?journey=setup&volume=low&worldPass=10');
 await p.getByRole('button',{name:'Character Creator'}).click();
 assert.equal(await p.locator('#jr-preset option').count(),50);
 await p.locator('#jr-preset').selectOption('hearth-21');
 await p.locator('#jr-hair').selectOption('braid');
 await p.waitForTimeout(1200);
 await p.getByRole('button',{name:'Begin relic expedition'}).click();
 await p.locator('#relief-journey-hud').waitFor({state:'visible',timeout:90000});
 assert.match(await p.locator('#relief-journey-hud').textContent(),/Find the Shrine Stone/);
 assert.equal(await p.evaluate(()=>performance.getEntriesByType('navigation').length),1);
 assert.deepEqual(e,[]);
 console.log('PASS: live-clock menu → same document Hearthward, 50 presets, braid selected, no URL reload or WebGL exception.');
}finally{await b.close();}
