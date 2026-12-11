import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dest='artifacts/r14-main',cuts=process.env.R14_ONLY?[Number(process.env.R14_ONLY)]:[1,2,3,4,5];
await mkdir(dest,{recursive:true});
const bundled=resolve('artifacts/r14-kit-pass'),finalDir=resolve(process.env.R14_DIST??'dist');
let current='01';
const listening=createServer(async(req,res)=>{
 try{const [, ...pieces]=new URL(req.url,'http://localhost').pathname.split('/');if(pieces.some(p=>p==='..'))throw Error();
 const pass=current;
 const key=pieces.join('/')||'index.html',dir=pass==='05'?finalDir:resolve(bundled,pass+'-dist');
 const data=await readFile(resolve(dir,key));
 const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.css':'text/css'};
 res.writeHead(200,{'Content-Type':mime[extname(key)]??'application/octet-stream'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(y=>listening.listen(0,'127.0.0.1',y));const base='http://127.0.0.1:'+listening.address().port;
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const receipts=[];
try{
 for(const i of cuts){
  const id=String(i).padStart(2,'0'),page=await b.newPage({viewport:{width:528,height:320}}),errors=[];
  current=id;const url=base+'/?expedition=0&capture=r13&volume=low';
  page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error'&&/GL_|WebGL|shader|THREE/i.test(e.text()))errors.push(e.text());});
  await page.goto(url,{waitUntil:'commit',timeout:60000});
  await page.waitForFunction(()=>typeof globalThis.r7WorldShot==='function',null,{timeout:60000}).catch(e=>{throw Error('Pass '+i+': '+e.message+' '+errors.join(' / '));});
  const proof=await page.evaluate(({i})=>{
   const eye=i===5?[12,3.4,-4150]:[8,2.45,-14-i*1.3],look=i===5?[10,1.5,-4180]:[20,3.2,-42];
   r7WorldShot({eye,look,time:25,delta:.016});
   const canvas=document.querySelector('canvas[data-engine]');
   const h=document.querySelector('aside[data-position]')??document.querySelector('aside[data-r7]');
   return {shot:canvas.toDataURL('image/png').split(',')[1],webgl2:!!canvas.getContext('webgl2'),
    world:h?.dataset?.renderPass?JSON.parse(h.dataset.renderPass).world:null,pass:h?.dataset?.productionPass??null,
    aa:canvas.dataset.antialias?JSON.parse(canvas.dataset.antialias):null};
  },{i});
  await page.close();
  assert.deepEqual(errors,[],id+' WebGL');
  const bytes=Buffer.from(proof.shot,'base64');assert.ok(bytes.length>12000,id+' canvas contains scene');
  if(i>=4)assert.equal(proof.pass,String(i));
  await writeFile(dest+'/pass-'+id+'.png',bytes);
  const file=await readFile(i===5?resolve(finalDir,'index.html'):resolve(bundled,id+'-dist','index.html'),'utf8');
  const main=file.match(/assets\/game-[^"']+\.js/)?.[0];assert.ok(main);
  const mainBytes=await readFile(resolve(i===5?finalDir:resolve(bundled,id+'-dist'),main));
  receipts.push({id,runtimeBundle:main,sha256:createHash('sha256').update(mainBytes).digest('hex'),imageBytes:bytes.length,webgl2:proof.webgl2,aa:proof.aa,world:proof.world,errors});
  console.log('Browser capture passed',id);
 }
 assert.equal(new Set(receipts.map(r=>r.sha256)).size,receipts.length);
 await writeFile(dest+'/browser-passes'+(cuts.length===1?'-'+cuts[0]:'')+'.json',JSON.stringify({pass:true,scope:'distinct built bundles launched in actual Chromium at each stage; stage 05 distant camera samples world only, not an on-foot traversal',receipts},null,2)+'\n');
}finally{await b.close();listening.close();}
