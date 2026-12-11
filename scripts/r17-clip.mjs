import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const base=process.env.BASE_URL??'http://127.0.0.1:43718/',out='artifacts/r17/frames';
await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage({viewport:{width:560,height:336}});
 await p.goto(base+'character-foundry.html?capture=1');await p.addStyleTag({content:'.stage{position:fixed!important;inset:0!important;height:100vh!important;max-height:none!important;min-height:0!important;z-index:10}'});
 await p.waitForFunction(()=>!!window.r17Shot);
 const shots=[
  {view:'lineup',motion:'idle'},
  {view:'head',input:{lineage:'human',seed:23,skin:'deep',hair:'close-curls',build:'athletic'},motion:'idle'},
  {view:'single',input:{lineage:'elf',seed:93,skin:'ebony',hair:'braid',hairColor:'silver',build:'full'},motion:'walk'},
  {view:'single',input:{lineage:'dwarf',seed:34,skin:'copper',hair:'waves',build:'broad',outfit:'forge'},motion:'light_attack'},
  {view:'single',input:{lineage:'troll',seed:53,skin:'slate',hair:'shorn',build:'lean',outfit:'scout'},motion:'run'}];
 const N=96;
 for(const [part,s] of shots.entries()){
  for(let lo=0;lo<N;lo+=16){
   const frames=await p.evaluate(({s,lo,N})=>{
    const a=[];
    for(let k=lo;k<Math.min(lo+16,N);k++){
     const t=k/(N-1),u=t*t*(3-2*t);const angle=s.view==='lineup'?-.038+u*.10:-.44+u*1.27;
     const e=window.r17Shot({...s,angle,frames:3,jpeg:true});
     a.push(e.image.split(',')[1]);
    }return a;
   },{s,lo,N});
   await Promise.all(frames.map((x,i)=>writeFile(out+'/'+String(part*N+lo+i).padStart(4,'0')+'.jpg',Buffer.from(x,'base64'))));
  }console.log('R17 clip scene '+(part+1));
 }
 assert.equal(shots.length*N,480);
}finally{await b.close();}
