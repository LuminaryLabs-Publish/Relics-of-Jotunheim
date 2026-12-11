import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir,writeFile } from 'node:fs/promises';
const root=process.env.BASE_URL??'http://127.0.0.1:43501/',out='artifacts/r15/browser';
await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],shots=[];
function trace(p){
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',o=>{if(o.type()==='error')errors.push(o.text());});
 p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());});
}
let game;
try{
 const foundry=await b.newPage({viewport:{width:900,height:570}});trace(foundry);
 await foundry.goto(root+'enemy-foundry.html?capture=1&reel=1&model=brine-crawler',{waitUntil:'commit',timeout:90000});
 await foundry.waitForFunction(()=>!!window.rojFoundryShot,null,{timeout:90000});
 for(const [title,yaw,pose,progress,speed,time] of [
 ['front',Math.PI,false,0,0,0],['matched-three-quarter',2.6,false,0,0,0],['profile',Math.PI*.5,false,0,0,0],
 ['rear',.25,false,0,0,0],['foreleg-flex',2.6,true,.79,1.65,.73],
 ['opposing-flex',4.29,true,.25,1.75,1.42],['near-coast-neighbor',2.60,false,0,0,.75]]){
  const intended=title==='near-coast-neighbor'?'foam-hunter':'brine-crawler';
  const x=await foundry.evaluate(options=>window.rojFoundryShot(options),{id:intended,yaw,pose,progress,speed,time});
  assert.equal(x.art,intended==='brine-crawler'?'r15-brine-pbr':'existing');
  assert.ok(x.triangles>1000);
  const bytes=Buffer.from(x.image.split(',')[1],'base64');const hash=createHash('sha256').update(bytes).digest('hex');
  await writeFile(out+'/'+title+'.png',bytes);shots.push({title,id:intended,art:x.art,triangles:x.triangles,sha256:hash});
 }
 assert.equal(new Set(shots.map(x=>x.sha256)).size,shots.length);
 const p=await b.newPage({viewport:{width:800,height:485}});trace(p);
 await p.clock.install();
 await p.goto(root+'?expedition=4&capture=r11&captureHud=1&volume=low',{waitUntil:'commit',timeout:90000});
 await p.waitForFunction(()=>document.querySelector('#roj-hunt')?.dataset.hunt,null,{timeout:120000});
 await p.getByRole('button',{name:'Challenge · J'}).click();
 for(let i=0;i<28;i++){
  await p.clock.fastForward(100);
  const hunt=await p.locator('#roj-hunt').evaluate(e=>({stats:JSON.parse(e.dataset.hunt),art:e.dataset.art,target:e.dataset.target}));
  if(!hunt.art)continue;
  assert.equal(hunt.art,'r15-brine-pbr');assert.equal(hunt.stats[0],'brine-crawler');assert.equal(hunt.stats[1],'active');
  game={hunt};break;
 }
 assert.ok(game,'Serpent Coast Brine Crawler hunt never bound new art');
 await p.screenshot({path:out+'/serpent-coast-hunt.png'});
 await p.keyboard.down('r');await p.clock.fastForward(300);await p.keyboard.up('r');
 game.restart=await p.locator('#roj-hunt').evaluate(e=>({stats:JSON.parse(e.dataset.hunt),art:e.dataset.art??null}));
 assert.equal(game.restart.stats[1],'ready');assert.equal(game.restart.art,null);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({pass:true,shots,game,errors},null,2));
 await writeFile(out+'/receipt.json',JSON.stringify({pass:true,shots,game,errors},null,2)+'\n');
}catch(e){
 await writeFile(out+'/receipt.json',JSON.stringify({pass:false,shots,game,errors,failure:String(e)},null,2)+'\n');throw e;
}finally{await b.close();}
