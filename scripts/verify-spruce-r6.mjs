import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {reviewSeeds} from '../src/kit-noise.js';
const url=(process.env.BASE_URL??'http://127.0.0.1:4182/')+'spruce-review.html',target=process.env.REVIEW_OUT??'artifacts/spruce/r6';
mkdirSync(target,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:1304,height:950}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',e=>{if(e.type()==='error'&&/WebGL|shader|THREE/i.test(e.text()))errors.push(e.text());});
const filename=name=>target+'/'+name+'.png', ready=()=>p.waitForFunction(()=>document.body.dataset.spruceStage==='10',{},{timeout:30000});
await p.goto(url+'?detail=1');await ready();
await p.locator('#toggle').click();
await p.locator('#mount canvas').screenshot({path:filename('Spruce R6 - detail')});
const views=[];
for(const [i,key] of ['front','side','back','low','top'].entries()){
 await p.locator('#angle').selectOption(String(i));
 await p.waitForTimeout(250);
 const bytes=await p.locator('#mount canvas').screenshot({path:filename(key)});
 views.push({key,hash:createHash('sha256').update(bytes).digest('hex')});
}
assert.equal(new Set(views.map(v=>v.hash)).size,5);
await p.locator('#gridButton').click();
await p.waitForFunction(()=>document.body.dataset.gridReady==='100',{},{timeout:240000});
const sheet=p.locator('#sheet');
await sheet.screenshot({path:filename('Spruce R6 - 100 seeds'),timeout:30000});
const hashes=await sheet.evaluate(c=>{
 const ctx=c.getContext('2d'),hashes=[];
 for(let i=0;i<100;i++){let h=2166136261;for(const byte of ctx.getImageData(i%10*128+4,Math.floor(i/10)*128+4,119,98).data)h=Math.imul(h^byte,16777619);hashes.push(h);}
 return hashes;
});
assert.equal(new Set(hashes).size,100);
await sheet.click({position:{x:190,y:65}});
const selected=reviewSeeds()[1];assert.equal(await p.locator('#seed').inputValue(),String(selected.seed));
for(const [key,value] of Object.entries(selected.controls))assert.equal(await p.locator('#'+key).inputValue(),String(value));
await p.locator('#snow').focus();await p.keyboard.press('Home');assert.equal(await p.locator('#snow').inputValue(),'0');
await p.waitForFunction(()=>new URL(location.href).searchParams.get('snow')==='0');
const tileBeforeRandom=await p.locator('#seed').inputValue();
await p.locator('#randomize').click();
assert.notEqual(await p.locator('#seed').inputValue(),tileBeforeRandom);
assert.deepEqual(errors,[]);
writeFileSync(target+'/browser.json',JSON.stringify({pass:true,views,renderedSeeds:100,distinctTilePixels:100,gridSelection:true,randomize:true,slider:true,errors},null,2));
writeFileSync(target+'/seed-settings.json',JSON.stringify(reviewSeeds(),null,2));
console.log('Passed five views, 100 unique rendered tiles, linked tile settings, slider and Randomize');
}finally{await b.close();}
