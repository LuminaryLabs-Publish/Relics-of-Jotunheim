import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='artifacts/r21-town',b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const urls=[process.env.BEFORE,process.env.AFTER];
const pages=await Promise.all(urls.map(()=>b.newPage({viewport:{width:396,height:228}})));
const ids=['Before','After'],errors=[],fps=6,n=42;
await mkdir(out,{recursive:true});
try{
 await Promise.all(pages.map(async (p,i)=>{
  p.on('pageerror',e=>errors.push(ids[i]+': '+e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGL|shader|GL_INVALID/i.test(e.text()))errors.push(ids[i]+': '+e.text());});
  await p.goto(urls[i]+'?expedition=0&review=1&reviewBudget=1&volume=low',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>!!window.rojReview,null,{timeout:150000});
 }));
 const ff=ids.map(id=>spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-crf','20',out+'/Town '+id+'.mp4'],{stdio:['pipe','inherit','inherit']}));
 const record=[];
 for(let i=0;i<n;i++){
  const v=await Promise.all(pages.map(p=>p.evaluate(({i,fps})=>{
   const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
   if(i===3)key('keydown','w');if(i===18)key('keyup','w');
   if(i===1)for(const k of ['e','3','g']){key('keydown',k);key('keyup',k);rojReview({seconds:.1});}
   const yaw=i<18?0:-Math.min(2.65,(i-18)*.23);
   const state=rojReview({seconds:1/fps,look:[yaw,.24],render:true});
   return {state,image:document.querySelector('#app > canvas').toDataURL('image/jpeg',.93).split(',')[1]};
  },{i,fps})));
  for(const [k,r] of v.entries()){
   const img=Buffer.from(r.image,'base64');assert.ok(img.length>1000);
   if(!ff[k].stdin.write(img))await once(ff[k].stdin,'drain');
   if(i===0||i===20||i===40)await writeFile(out+'/Town '+ids[k]+' - Frame '+i+'.jpg',img);
  }
  if(i%6===0)record.push({t:i/fps,before:v[0].state,after:v[1].state});
 }
 for(const f of ff)f.stdin.end();
 const status=await Promise.all(ff.map(f=>once(f,'close')));assert.deepEqual(status,[[0,null],[0,null]]);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/ab-receipt.json',JSON.stringify({pass:true,frames:n,fps,record,errors},null,2));
}finally{await b.close();}
