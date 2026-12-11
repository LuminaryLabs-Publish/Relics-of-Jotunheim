import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const url=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r20';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:1100,height:650},reducedMotion:'reduce'}),errors=[],screens=[];
page.on('pageerror',e=>errors.push(String(e)));
try{
 await page.goto(url+'?volume=low',{waitUntil:'domcontentloaded'});
 const menu=page.locator('#main-menu');await menu.waitFor({timeout:120000});
 await page.locator('[data-menu-relic-renderer]').waitFor();
 for(const [width,height] of [[1100,650],[390,760]]){
  await page.setViewportSize({width,height});
  const geometry=await page.locator('.ro-relic-row').evaluateAll(rows=>rows.map(r=>{
   const a=r.querySelector('.ro-relic-slot').getBoundingClientRect(),b=r.querySelector('.ro-action-label').getBoundingClientRect();
   return {id:r.id,recipe:r.querySelector('.ro-relic-slot').dataset.relicSlot,gap:b.left-a.right,width:b.width,top:a.top,bottom:a.bottom};
  }));
  assert.equal(geometry.length,4);assert.ok(geometry.every(x=>x.gap>=15&&x.top>=0&&x.bottom<=height));
  const file=out+'/Relic Title - '+width+'.png';await page.screenshot({path:file,timeout:120000});
  screens.push({file,geometry});
 }
 const creator=page.getByRole('navigation',{name:'Start menu'}).getByRole('button',{name:'Character Creator'});
 await creator.press('Enter',{timeout:30000});
 await page.locator('#character-menu').waitFor({state:'visible',timeout:30000});
 await page.locator('#close-character-menu').dispatchEvent('click');
 await page.locator('#character-menu').waitFor({state:'hidden',timeout:30000});
 await page.getByRole('button',{name:'Begin expedition'}).dispatchEvent('click');
 assert.equal(await menu.getAttribute('data-mode'),'opening');
 await page.getByRole('button',{name:'Skip opening'}).dispatchEvent('click');
 assert.equal(await menu.getAttribute('data-mode'),'playing');
 await page.waitForFunction(()=>document.querySelector('aside[data-position]')?.dataset.position==='0.000,0.000,0.000');
 assert.deepEqual(errors,[]);await writeFile(out+'/relic-title-browser.json',JSON.stringify({pass:true,screens,keyboardCreator:true,begin:true,skip:true,errors},null,2)+'\n');
}finally{await browser.close();}
