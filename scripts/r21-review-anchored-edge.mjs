import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const dir='artifacts/r21-landforms/alternative-edge';
await mkdir(dir,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const p=await b.newPage(),errors=[];
p.on('pageerror',e=>errors.push(e.message));
try{
 await p.goto('http://127.0.0.1:43513/scripts/r21-landform-review.html');
 await p.waitForFunction(()=>typeof reviewLandform==='function');
 async function render(options){const png=await p.evaluate(o=>reviewLandform(o),options);return Buffer.from(png.split(',')[1],'base64');}
 for(const edge of ['original','anchored'])for(const [view,angle,up] of [['front',0,.19],['three-quarter',.64,.48],['profile',1.57,.17],['rear',3.14,.29],['aerial',.80,1.29]]){
  const f=await render({kind:'mountain',index:3,edge,ground:false,angle,up});
  await writeFile(dir+'/'+edge+'-'+view+'.png',f);
  if(view==='three-quarter')await writeFile(dir+'/'+edge+'-grounded.png',await render({kind:'mountain',index:3,edge,ground:true,angle,up}));
 }
 const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','8','-vcodec','png','-i','pipe:0','-an','-vcodec','libx264','-threads','2','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/Skirt to Terrain - A B.mp4'],{stdio:['pipe','inherit','inherit']});
 for(const edge of ['original','anchored'])for(let i=0;i<24;i++){
  const f=await render({kind:'mountain',index:3,edge,ground:true,width:368,height:220,angle:i/24*2*Math.PI,up:.34});
  if(!ff.stdin.write(f))await once(ff.stdin,'drain');
 }
 ff.stdin.end();assert.equal((await once(ff,'close'))[0],0);
 assert.deepEqual(errors,[]);
 await writeFile(dir+'/receipt.json',JSON.stringify({sameSeedIndex:3,existingPass:3,productionApproved:false,eliminates:'continuous raised rim, not the closed mesh flange',actualWebGLFrames:48,errors},null,2)+'\n');
}finally{await b.close();}
