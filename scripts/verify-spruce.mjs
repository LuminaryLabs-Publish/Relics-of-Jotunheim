import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
const root=process.env.REVIEW_OUT??'artifacts/spruce',url=process.env.BASE_URL??'http://127.0.0.1:4182/';
mkdirSync(root+'/passes',{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const report={passes:[],shaderErrors:[],pageErrors:[]};
try{
 const lab=await b.newPage({viewport:{width:740,height:630}});
 lab.on('pageerror',e=>report.pageErrors.push(e.message));lab.on('console',e=>{if(e.type()==='error'&&/shader|WebGLProgram|THREE\./i.test(e.text()))report.shaderErrors.push(e.text());});
 for(let pass=1;pass<=10;pass++){
  await lab.goto(url+'spruce-review.html?pass='+pass);
  await lab.waitForFunction(n=>+document.body.dataset.spruceStage===n,pass,{timeout:18000});
  if(pass>=9)await lab.waitForFunction(()=>+document.body.dataset.wind>.014);
  else assert.equal(await lab.locator('body').getAttribute('data-wind'),'0.00000');
  const name='pass-'+String(pass).padStart(2,'0')+'.png';
  const img=await lab.screenshot({path:root+'/passes/'+name});
  report.passes.push({pass,image:name,frameHash:createHash('sha256').update(img).digest('hex'),wind:Number(await lab.locator('body').getAttribute('data-wind'))});
 }
 assert.equal(new Set(report.passes.map(x=>x.frameHash)).size,10);
 const firstWindFrame=await lab.locator('#mount canvas').screenshot();
 const wind=Number(await lab.locator('body').getAttribute('data-wind'));await lab.waitForFunction(w=>Math.abs(+document.body.dataset.wind-w)>.012,wind);
 const second=await lab.locator('#mount canvas').screenshot();
 assert.notDeepEqual(firstWindFrame,second);report.windPixelChange=true;
 await lab.getByRole('button',{name:'Pause wind'}).click();
 const halted=await lab.locator('body').getAttribute('data-wind');await lab.waitForTimeout(160);assert.equal(await lab.locator('body').getAttribute('data-wind'),halted);
 report.windMovesAndPauses=true;
 await lab.goto(url+'spruce-review.html?pass=10&lod=1');await lab.waitForFunction(()=>+document.body.dataset.spruceStage===10);
 assert.match(await lab.locator('#stats').textContent(),/LOD 1/);await lab.screenshot({path:root+'/Far LOD.png'});
 await lab.goto(url+'spruce-review.html?pass=10&detail=1');await lab.waitForFunction(()=>+document.body.dataset.spruceStage===10);
 await lab.screenshot({path:root+'/Spruce Needle and Bark Detail.png'});await lab.close();
 const p=await b.newPage({viewport:{width:1080,height:680}});const glbs=[];p.on('response',r=>{if(r.ok()&&/\/spruce\/Spruce-.*\.glb/.test(r.url()))glbs.push(r.url().split('/').at(-1));});
 p.on('pageerror',e=>report.pageErrors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/shader|WebGLProgram|THREE\./i.test(e.text()))report.shaderErrors.push(e.text());});
 await p.goto(url+'?expedition=0');
 await p.waitForFunction(()=>{const h=document.querySelector('aside[data-position]');return h&&Number(h.dataset.spruceCount)>0&&h.dataset.surface==='grass-stone-pbr-r4';},{timeout:25000});
 const hud=p.locator('aside[data-position]');
 const read=()=>hud.first().evaluate(e=>[...e.dataset.position.split(',').map(Number),Number(e.dataset.spruceCount),Number(e.dataset.spruceNear)]);
 let a=await read();assert.ok(a[3]>0&&a[4]>0);
 await p.screenshot({path:root+'/Spruces in Hymirs Hall.png'});
 await p.keyboard.down('w');
 try{await p.waitForFunction(z=>Number(document.querySelector('aside[data-position]').dataset.position.split(',')[2])<z-5,a[2],{timeout:38000});}finally{await p.keyboard.up('w');}
 assert.ok(new Set(glbs).size>=2);assert.ok(a[4]<a[3]);report.inWorld={spruceCount:a[3],nearAtSpawn:a[4],walked:true,loadedBakedGLBs:[...new Set(glbs)]};
 await p.goto(url);await p.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''));
 assert.equal(await p.locator('aside[data-position]').count(),0);report.arena=true;
 assert.deepEqual(report.shaderErrors,[]);assert.deepEqual(report.pageErrors,[]);report.pass=true;
}finally{await b.close();writeFileSync(root+'/browser.json',JSON.stringify(report,null,2));console.log(report);}
