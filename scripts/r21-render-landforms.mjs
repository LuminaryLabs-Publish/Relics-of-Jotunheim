import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const dir='artifacts/r21-landforms';
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
await mkdir(dir+'/grid',{recursive:true});
const p=await b.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
const seen={};
try{
 await p.goto('http://127.0.0.1:43511/scripts/r21-landform-review.html');
 await p.waitForFunction(()=>typeof reviewLandform==='function',{},{timeout:60000});
 async function shot(file,input){
  const url=await p.evaluate(input=>reviewLandform(input),input);
  const data=Buffer.from(url.split(',')[1],'base64');assert.ok(data.length>1600);
  await writeFile(dir+'/'+file,data);return data;
 }
 for(const kind of ['mountain','hills']){
  const index=kind==='mountain'?3:2;
  for(const pass of [0,1,2,3])await shot(kind+'-pass-'+pass+'.png',{kind,index,pass});
  for(const [id,angle,up] of [['front',0,.19],['three-quarter',.64,.48],['profile',Math.PI*.5,.17],['rear',Math.PI,.29],['aerial',.80,1.29]])
   await shot(kind+'-'+id+'.png',{kind,index,angle,up});
  const video=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','8','-vcodec','png','-i','pipe:0','-an','-vcodec','libx264','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/'+kind+'-ab.mp4'],{stdio:['pipe','inherit','inherit']});
  for(const pass of [0,3])for(let i=0;i<24;i++){
   const input={kind,index,pass,width:368,height:220,angle:(i/24)*Math.PI*2,up:kind==='mountain'?.35:.47};
   const url=await p.evaluate(input=>reviewLandform(input),input),bytes=Buffer.from(url.split(',')[1],'base64');
   if(!video.stdin.write(bytes))await once(video.stdin,'drain');
  }
  video.stdin.end();assert.equal((await once(video,'close'))[0],0);
  seen[kind]=[];
  for(let index=0;index<100;index++){
   const controls={erosion:index===0?0:index===99?1:((index*37)%101)/100,layers:1+(index*11)%6,snow:index===0?0:index===99?1:((index*29)%101)/100};
   const opts={kind,index,controls,grid:true,lod:kind==='mountain'?index%2:0,width:152,height:104,angle:.55,up:.47};
   await shot('grid/'+kind+'-'+String(index).padStart(2,'0')+'.png',opts);
   seen[kind].push({...opts,seed:kind==='hills'?(90121+index*19349663)>>>0:undefined});
  }
 }
 assert.deepEqual(errors,[]);await writeFile(dir+'/render-evidence.json',JSON.stringify({ok:true,seen,errors},null,2)+'\n');
}finally{await b.close();}
