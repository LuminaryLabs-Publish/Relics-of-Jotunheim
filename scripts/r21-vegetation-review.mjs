import {chromium} from 'playwright';import {writeFile,mkdir} from 'node:fs/promises';import {spawn} from 'node:child_process';import {once} from 'node:events';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const out='artifacts/r21-vegetation';await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:395,height:302}});const errors=[];p.on('pageerror',e=>errors.push(String(e)));
p.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text());});
const kits=['hero','wood','pbr','forest','shrub','grass'],record=[];
try{
 await p.goto('http://127.0.0.1:43644/scripts/r21-vegetation-review.html',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>!!globalThis.vegReview,null,{timeout:40000});
 for(const kit of kits){
  const result={kit,changedViews:0};
  for(const [view,angle] of [['front',0],['turn',.75],['rear',2.76]]){
   const bytes=[];
   for(const flag of [true,false]){
    const frame=await p.evaluate(([kit,flag,angle])=>vegReview(kit,flag,angle,1),[kit,flag,angle]);
    const blob=Buffer.from(frame,'base64');assert.ok(blob.length>5000);
    await writeFile(out+'/'+kit+'-'+(flag?'before':'candidate')+'-'+view+'.jpg',blob);bytes.push(createHash('sha256').update(blob).digest('hex'));
   }if(bytes[0]!==bytes[1])result.changedViews++;
  }
  record.push(result);
 }
 const enc=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','8','-vcodec','mjpeg','-i','pipe:0','-an',
 '-c:v','libx264','-pix_fmt','yuv420p','-preset','veryfast','-movflags','+faststart',out+'/Vegetation Solo Candidate Review.mp4'],{stdio:['pipe','inherit','inherit']});
 for(const kit of kits)for(let i=0;i<12;i++){
  const frame=await p.evaluate(([kit,i])=>vegReview(kit,false,.18+i*.15,i/8),[kit,i]);
  if(!enc.stdin.write(Buffer.from(frame,'base64')))await once(enc.stdin,'drain');
 }
 enc.stdin.end();assert.equal((await once(enc,'close'))[0],0);
 assert.deepEqual(errors,[]);
 await writeFile(out+'/receipt.json',JSON.stringify({pass:true,record,frames:72,fps:8,errors,scope:'isolated candidate QA only; no whole-game acceptance'},null,2));
}finally{await b.close();}
