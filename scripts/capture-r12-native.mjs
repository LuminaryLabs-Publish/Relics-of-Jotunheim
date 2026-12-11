import {chromium} from 'playwright';import fs from 'node:fs';import {spawn} from 'node:child_process';import {once} from 'node:events';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
import {createWorldFields} from '../src/r9-world-fields.js';
const out='artifacts/r12',base=process.env.BASE_URL??'http://127.0.0.1:43221/';
const fps=24,count=Number(process.env.COUNT??360),cut=Number(process.env.CUT??0);
const d=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const f=createWorldFields({seed:d.seed+109}),c=f.crossing(1,-2),mix=(x,y,t)=>x+(y-x)*t;
const shots=[
 {scene:0,label:'Sky breaks above Hymir’s Hall',pose:t=>({eye:[-27+6*t,2.4,-24+6*t],look:[27,8+6*t,1+5*t]})},
 {scene:0,label:'Forest stands and undergrowth',pose:t=>({eye:[mix(6.5,9,t),1.68,-14-8*t],look:[mix(13,18,t),3.5,-27-4*t]})},
 {scene:1,label:'Alternate fork toward the bridge',pose:t=>{const z=mix(-234,-264,t);return {eye:[f.pathCenter(z,1)+4,3.7,z],look:[f.pathCenter(z-18,1),1.1,z-18]};}},
 {scene:1,label:'Second river and the return bank',pose:t=>({eye:[c.mid.x+mix(11,5,t),mix(6,3.7,t),c.mid.z+mix(-16,-7,t)],look:[c.mid.x,.6,c.mid.z+mix(4,8,t)]})},
];
const shot=shots[cut];assert.ok(shot&&count>1);
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:Number(process.env.WIDTH??480),height:Number(process.env.HEIGHT??288)}}),errors=[],frameHashes=new Set(),frameTime=[];
p.on('pageerror',e=>errors.push(String(e)));
p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
let processVideo;
try{
 await p.goto(base+'?expedition='+shot.scene+'&capture=r12&volume=low',{waitUntil:'commit',timeout:90000});
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:90000});
 const file=out+'/cut-'+cut+'.mp4';
 processVideo=spawn('ffmpeg',['-y','-loglevel','error','-threads','1','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-preset','veryfast','-crf','20','-movflags','+faststart',file],{stdio:['pipe','inherit','inherit']});
 for(let i=0;i<count;i++){
  const q=i/(count-1),t=q*q*(3-2*q), at=Date.now();
  const image=await p.evaluate(info=>{
   r7WorldShot(info);
   return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.93).split(',')[1];
  },{...shot.pose(t),delta:1/fps,time:21+i/fps});
  const bytes=Buffer.from(image,'base64');frameTime.push(Date.now()-at);
  frameHashes.add(createHash('sha256').update(bytes).digest('hex'));
  if(!processVideo.stdin.write(bytes))await once(processVideo.stdin,'drain');
  if(i===Math.floor(count/2))fs.writeFileSync(out+'/native-reel-view-'+cut+'.jpg',bytes);
  if((i+1)%60===0||i===count-1)console.log('cut',cut,i+1,'/',count);
 }
 processVideo.stdin.end();const [code]=await once(processVideo,'close');
 assert.equal(code,0);assert.ok(frameHashes.size>=count*.99);assert.deepEqual(errors,[]);
 const times=frameTime.sort((a,b)=>a-b);
 fs.writeFileSync(out+'/cut-'+cut+'.json',JSON.stringify({shot:shot.label,fps,encodedFrames:count,uniqueActualEngineFrames:frameHashes.size,medianSoftwareProductionMs:times[Math.floor(times.length/2)],errors,note:'Frames rendered at fixed 1/24-second game-time intervals, no frame interpolation; not a real-time hardware FPS measurement.'},null,2));
}finally{if(processVideo?.exitCode===null)processVideo.kill();await b.close();}
