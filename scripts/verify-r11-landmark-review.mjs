import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const port=process.env.R11_REVIEW_PORT??4189;
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const dir='artifacts/r11';fs.mkdirSync(dir,{recursive:true});const proof=[];
try {
 const page=await b.newPage({viewport:{width:1110,height:1060}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 for(const kind of ['rock','totem','mountain']){
  await page.goto(`http://127.0.0.1:${port}/scripts/r11-landmark-review.html?kind=${kind}&grid=1`);
  await page.waitForFunction(()=>document.querySelector('#label').dataset.done==='grid',null,{timeout:90000});
  const seeds=await page.evaluate(()=>window.r11Gallery);
  assert.equal(new Set(seeds.map(r=>r.seed)).size,100);
  const hashes=await page.locator('#sheet').evaluate(cv=>{
    const c=cv.getContext('2d'),s=new Set();
    for(let i=0;i<100;i++){let h=2166136261;for(const v of c.getImageData(i%10*106,Math.floor(i/10)*100,106,79).data)h=Math.imul(h^v,16777619);s.add(h);}
    return s.size;
  });
  assert.equal(hashes,100);
  await page.locator('#sheet').screenshot({path:`${dir}/${kind}-100-grid.png`});
  await page.getByRole('button',{name:'Passes and angles'}).click();
  await page.waitForFunction(()=>document.querySelector('#label').dataset.done==='review');
  await page.locator('#sheet').screenshot({path:`${dir}/${kind}-passes-clay-color.png`});
  proof.push({kit:kind,distinctFrames:hashes,placementIds:seeds});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+'/landmark-review.json',JSON.stringify({proof,errors},null,2)+'\n');
 console.log(proof.map(x=>[x.kit,x.distinctFrames]));
} finally {await b.close();}
