import {chromium} from 'playwright';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createWorldFields} from '../src/r9-world-fields.js';
const out='artifacts/r13-reel',base=process.env.BASE_URL??'http://127.0.0.1:4173/';
const cut=Number(process.env.CUT??0),fps=24;
const d=JSON.parse(fs.readFileSync('public/expedition/content.json'));
const f=createWorldFields({seed:d.seed+109}),c=f.crossing(1,-2),mix=(a,b,t)=>a+(b-a)*t;
const shots=[
 {scene:0,length:8,label:'God rays over Hymir’s Hall',pose:t=>({eye:[-26+5*t,2.55,-24+4*t],look:[28-1*t,9+4*t,1+4*t]})},
 {scene:0,length:8,label:'Forest survey route',pose:t=>({eye:[6.8+2*t,1.78,-15-7*t],look:[13+4*t,3.5,-27-4*t]})},
 {scene:1,length:8,label:'Highland crossing and water',pose:t=>({eye:[c.mid.x+mix(10,6,t),mix(5.7,4,t),c.mid.z+mix(-15,-8,t)],look:[c.mid.x,.6,c.mid.z+mix(4,7,t)]})},
 ...['hearth-votary','salt-ridge','antler-harrow','ferry-widow','brine-crawler','thunder-echo'].map((id,i)=>({id,label:id,length:6,yaw:i%2?2.40:3.80,travel:i%2?.92:-.92}))
];
const shot=shots[cut],count=process.env.COUNT?Number(process.env.COUNT):shot.length*fps;
fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:480,height:288},deviceScaleFactor:1}),errors=[],hash=new Set();
p.on('pageerror',e=>errors.push(String(e)));
p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
let encoder;
try{
 await p.goto(base+(shot.id?'enemy-foundry.html?capture=1&reel=1':'?expedition='+shot.scene+'&capture=r13&volume=low'),{waitUntil:'commit',timeout:45000});
 await p.waitForFunction(shot.id?()=>typeof rojFoundryShot==='function':()=>typeof r7WorldShot==='function',null,{timeout:45000});
 encoder=spawn('ffmpeg',['-y','-loglevel','error','-threads','1','-framerate',String(fps),'-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','1','-pix_fmt','yuv420p','-preset','veryfast','-crf','20','-movflags','+faststart',out+'/cut-'+cut+'.mp4'],{stdio:['pipe','inherit','inherit']});
 for(let i=0;i<count;i++){
  const q=i/(count-1),t=q*q*(3-2*q),time=i/fps;
  const image=shot.id?await p.evaluate(info=>rojFoundryShot(info).image.split(',')[1],{id:shot.id,yaw:shot.yaw+shot.travel*t,pose:t>.24,time,progress:Math.min(.9,Math.max(0,(t-.24)*1.8)),speed:t<.24?1.1:0,jpeg:true}):
   await p.evaluate(info=>{r7WorldShot(info);return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.93).split(',')[1];},{...shot.pose(t),delta:1/fps,time:21+time});
  const bytes=Buffer.from(image,'base64');hash.add(createHash('sha256').update(bytes).digest('hex'));
  if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain');
  if(i===Math.floor(count/2))fs.writeFileSync(out+'/still-'+cut+'.jpg',bytes);
 }
 encoder.stdin.end();const [status]=await once(encoder,'close');
 assert.equal(status,0);assert(hash.size>=count*.97);assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/cut-'+cut+'.json',JSON.stringify({shot:shot.label,kind:shot.id?'Foundry model animation':'moving in-game camera',encodedFrames:count,uniqueNativeFrames:hash.size,fps,errors},null,2));
 console.log(cut,shot.label,hash.size,'native frames');
}finally{if(encoder?.exitCode===null)encoder.kill();await b.close();}
