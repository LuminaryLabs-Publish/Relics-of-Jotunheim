import {chromium} from 'playwright';
import {enemyCatalog} from '../src/r13-enemy-catalog.js';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir='artifacts/r13-foundry';await mkdir(dir+'/models',{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:790,height:640},deviceScaleFactor:1}),errors=[],rendered=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',e=>{if(e.type()==='error'&&/webgl|shader|three/i.test(e.text()))errors.push(e.text());});
try{
 await p.goto(new URL('enemy-foundry.html?capture=1',process.env.BASE_URL??'http://127.0.0.1:4173/').href);
 await p.waitForFunction(()=>typeof rojFoundryShot==='function');
 for(const enemy of enemyCatalog){
  const views=[['front',Math.PI,false],['side',Math.PI/2,false],['back',0,false],['telegraph',2.34,true]],manifest=[];
  for(const [view,yaw,pose] of views){
   const {image,...detail}=await p.evaluate(a=>rojFoundryShot(a),{id:enemy.id,yaw,pose});
   const bytes=Buffer.from(image.split(',')[1],'base64');
   assert.ok(bytes.length>4500,enemy.id+': '+view+' drawn');
   assert.equal(detail.aa.mode,'fxaa');assert.ok(detail.triangles>100);
   await writeFile(dir+'/models/'+enemy.id+'-'+view+'.png',bytes);
   manifest.push({view,...detail,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  assert.equal(new Set(manifest.map(x=>x.sha256)).size,4,enemy.id+' views must differ');
  rendered.push({id:enemy.id,name:enemy.name,region:enemy.region,views:manifest});
  if(rendered.length%9===0) console.log(rendered.length+' model sets captured');
 }
 assert.equal(new Set(rendered.map(x=>x.views[0].sha256)).size,rendered.length);
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/render-receipt.json',JSON.stringify({pass:true,profiles:rendered.length,nativeFrames:rendered.length*4,rendered,errors},null,2)+'\n');
}finally{await b.close();}
