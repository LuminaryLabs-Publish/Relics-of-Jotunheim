import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.BASE_URL??'http://127.0.0.1:43609/',dir='artifacts/r16/reel';
await mkdir(dir,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:432,height:288}});const fps=8,len=96;
 const shots=[
  {type:'rival',id:'brine-crawler',seed:23},{type:'rival',id:'brine-crawler',seed:91},{type:'player',id:'fighter',seed:0},
  {type:'rival',id:'fir-ghost',seed:33},{type:'world',id:'waystone',seed:42}];
 const urls={rival:'enemy-foundry.html?capture=1&reel=1&reelFast=1',player:'scripts/r16-player-lab.html?reel=1',world:'r16-environment.html?capture=1'};
 for(const [part,shot] of shots.entries()){
  if(process.env.R16_REEL_ONLY&&part!==Number(process.env.R16_REEL_ONLY))continue;
  await p.goto(base+urls[shot.type],{waitUntil:'commit'});
  await p.waitForFunction(type=>!!(type==='rival'?window.rojFoundryShot:type==='player'?window.r16PlayerShot:window.r16WorldShot),shot.type,{timeout:60000});
  for(let start=0;start<len;start+=16){
   const frames=await p.evaluate(async({shot,start,len})=>{
    const output=[],canvas=document.createElement('canvas');canvas.width=432;canvas.height=288;const ctx=canvas.getContext('2d');
    for(let i=start;i<Math.min(len,start+16);i++){
     const q=i/(len-1),v=q*q*(3-2*q),yaw=2.43+v*2.2;
     const raw=shot.type==='rival'?window.rojFoundryShot({id:shot.id,seed:shot.seed,yaw,pose:q>.4,speed:q>.4?.9:0,time:i/8,progress:q,jpeg:true}).image:
       shot.type==='player'?window.r16PlayerShot(-.41+v*.91,'run').image:window.r16WorldShot({id:shot.id,seed:shot.seed,yaw:.42+v*2.2});
     const img=new Image();img.src=raw;await img.decode();const k=Math.min(432/img.width,288/img.height);
     ctx.fillStyle='#162530';ctx.fillRect(0,0,432,288);const w=img.width*k,h=img.height*k;
     ctx.drawImage(img,(432-w)*.5,(288-h)*.5,w,h);output.push(canvas.toDataURL('image/jpeg',.94).split(',')[1]);
    }return output;
   },{shot,start,len});
   await Promise.all(frames.map((x,i)=>writeFile(dir+'/'+String(part*len+i+start).padStart(4,'0')+'.jpg',Buffer.from(x,'base64'))));
  }
  console.log('rendered',part+1,shot.id);
 }
}finally{await b.close();}
