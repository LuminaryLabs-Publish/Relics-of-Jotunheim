import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const out='artifacts/r15/reel-fast-frames';
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const fps=8,N=60*fps;
try{
 const p=await b.newPage({viewport:{width:432,height:288}});
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:43503/')+'enemy-foundry.html?capture=1&reel=1&model=brine-crawler&reelFast=1&quality=low');
 await p.waitForFunction(()=>!!window.rojFoundryShot);
 for(let lo=0;lo<N;lo+=16){
  const outFrames=await p.evaluate(([lo,N,fps])=>{
   const done=[],smooth=x=>x*x*(3-2*x);
   for(let i=lo;i<Math.min(lo+16,N);i++){
    const t=i/fps;
    const pose=t>=28&&t<46;
    const yaw=t<28?2.65-2*Math.PI*smooth(t/28):t<46?2.65+1.4*smooth((t-28)/18):4.25-1.13*smooth((t-46)/14);
    const x=window.rojFoundryShot({id:'brine-crawler',yaw,pose,progress:pose?.64+.24*Math.sin(t*.55):0,speed:pose?.78:0,time:t,jpeg:true,zoom:t>46?.90:1});
    if(x.art!=='r15-brine-pbr')throw Error('Stale art');
    done.push(x.image.split(',')[1]);
   }
   return done;
  },[lo,N,fps]);
  await Promise.all(outFrames.map((s,j)=>writeFile(out+'/'+String(lo+j).padStart(4,'0')+'.jpg',Buffer.from(s,'base64'))));
  if(lo%160===0)console.log(lo+'/'+N);
 }
 assert.equal(N,480);
}finally{await b.close();}
