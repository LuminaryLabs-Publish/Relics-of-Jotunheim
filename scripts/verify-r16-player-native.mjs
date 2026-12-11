import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dir='artifacts/r16-player';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await browser.newPage({viewport:{width:960,height:540}}),errors=[],frames=[];
p.on('pageerror',e=>errors.push(e.message));
try{
 const path=new URL('scripts/r16-player-lab.html',process.env.BASE_URL??'http://127.0.0.1:43341/');
 await p.goto(path.href,{waitUntil:'commit',timeout:40000});
 await p.waitForFunction(()=>!!globalThis.r16PlayerShot,null,{timeout:60000});
 for(const [id,angle,action] of [['front',0,'idle'],['turn',.72,'idle'],['stride',1.12,'walk']]){
  const row=await p.evaluate(([angle,action])=>globalThis.r16PlayerShot(angle,action),[angle,action]);
  const {image,...rest}=row,bin=Buffer.from(image.split(',')[1],'base64');
  assert.ok(rest.models.length>=5&&rest.models.every(model=>model.joints===22));
  assert.ok(rest.renderCalls>=rest.models.length&&bin.length>10000);
  await writeFile(dir+'/players-'+id+'.png',bin);frames.push({id,...rest,hash:createHash('sha256').update(bin).digest('hex')});
 }
 assert.equal(new Set(frames.map(row=>row.hash)).size,frames.length);assert.deepEqual(errors,[]);
 const result={pass:true,scope:'actual WebGL three-view render of the production player factory in software Chromium; not target hardware FPS',count:frames[0].models.length,frames,errors};
 await writeFile(dir+'/native-player.json',JSON.stringify(result,null,2)+'\n');console.log(result.count,result.scope);
}finally{await browser.close();}
