import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {R16_ENV_FAMILIES} from '../src/r16-environment-variants.js';
const out='artifacts/r16-environment';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 const p=await browser.newPage({viewport:{width:640,height:438}}),issues=[];
 p.on('pageerror',e=>issues.push(e.message));
 p.on('console',e=>{if(e.type()==='error'&&/WebGL|shader|THREE|GL_INVALID/i.test(e.text()))issues.push(e.text())});
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:4173/')+'r16-environment.html',{waitUntil:'commit',timeout:90000});
 await p.waitForFunction(()=>document.querySelector('#receipt').dataset.family==='hero-spruce',null,{timeout:60000});
 const receipt=async()=>p.locator('#receipt').evaluate(e=>({...e.dataset}));
 const canvas=async()=>Buffer.from(await p.locator('canvas').evaluate(e=>e.toDataURL('image/png').split(',')[1]),'base64');
 const rows=[];
 for(const f of R16_ENV_FAMILIES){
  await p.selectOption('#family',f);
  await p.locator('#seed').fill('0');await p.locator('#seed').dispatchEvent('change');
  const a=await canvas(),data=await receipt();
  await p.locator('#seed').fill('67');await p.locator('#seed').dispatchEvent('change');
  const b=await canvas(),v=await receipt();
  assert.equal(data.family,f);assert.equal(v.seeds,'67');assert.ok(+v.triangles>=20);
  assert.notDeepEqual(a,b,f+' rendered identically');
  const sha=b=>createHash('sha256').update(b).digest('hex');
  rows.push({family:f,a:sha(a),b:sha(b),triangles:v.triangles});
  if(['hero-spruce','shrub','stone-arch','mountain','waystone','river-reach','training-dummy','relic'].includes(f)){
   await p.locator('#nine').click();assert.equal((await receipt()).seeds.split(',').length,9);
   const frame=await canvas();fs.writeFileSync(out+'/'+f+'-compare.png',frame);
   await p.locator('#nine').click();
  }
 }
 await p.selectOption('#family','waystone');
 await p.locator('#rawSeed').fill('4294967295');await p.locator('#rawSeed').dispatchEvent('change');
 assert.equal((await receipt()).seedMode,'uint32');assert.equal((await receipt()).seeds,'4294967295');
 const downloadPromise=p.waitForEvent('download',{timeout:25000});
 await p.locator('#export').click();
 const download=await downloadPromise,exported=await download.path(),data=fs.readFileSync(exported);
 assert.ok(download.suggestedFilename().includes('4294967295'));
 assert.equal(data.toString('ascii',0,4),'glTF');
 assert.equal(data.readUInt32LE(4),2);
 assert.equal(data.readUInt32LE(8),data.length);
 fs.copyFileSync(exported,out+'/example-waystone.glb');
 assert.deepEqual(issues,[]);
 fs.writeFileSync(out+'/browser-swatches.json',JSON.stringify({method:'production Chromium canvas, two seeds per family plus six 9-up sheets',rows,export:{name:download.suggestedFilename(),bytes:data.length},issues},null,2));
 console.log(rows.length+' families / '+rows.length*2+' independently rendered variant views');
}finally{await browser.close();}
