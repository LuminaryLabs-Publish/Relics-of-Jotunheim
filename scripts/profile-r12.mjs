import {chromium} from 'playwright';import fs from 'node:fs';import assert from 'node:assert/strict';
const bases=[process.env.R11_URL??'http://127.0.0.1:43220/',process.env.BASE_URL??'http://127.0.0.1:43221/'];
const out='artifacts/r12';fs.mkdirSync(out,{recursive:true});
const queries=[
 {label:'forest',scene:0,eye:[-23,2.15,-20],look:[24,7.8,2]},
 {label:'moving-sky',scene:0,eye:[-24,2.4,-21],look:[27,11,3.5]},
 {label:'river',scene:0,eye:[-15,6.6,-169],look:[-2,1.75,-157]},
 {label:'alternate',scene:1,eye:[10,4.7,-310],look:[6,1.5,-299]}
];
const b=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:640,height:384}}),errors=[],rows=[];
p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error'&&/shader|WebGL|THREE/i.test(e.text()))errors.push(e.text());});
const stats=ms=>{const a=ms.filter(Number.isFinite).sort((a,b)=>a-b);return {n:a.length,p50:+a[Math.floor(a.length*.5)].toFixed(2),p95:+a[Math.ceil(a.length*.95)-1].toFixed(2)}};
try{
 for(const [v,base] of bases.entries())for(const quality of ['balanced','low']){
  for(const {label,scene,eye,look} of (process.env.FULL_PROFILE==='1'?queries:queries.filter(p=>p.label==='forest'||p.label==='river'))){
   await p.goto(base+'?expedition='+scene+'&capture='+(v?'r12':'r11')+'&perf=1&volume='+quality,{waitUntil:'commit',timeout:70000});
   await p.waitForFunction(()=>globalThis.r7WorldShot&&document.querySelector('aside[data-position]'),null,{timeout:90000});
   const row=await p.evaluate(({eye,look})=>{
    const ms=[],canvas=document.querySelector('canvas[data-engine]');
    for(let i=0;i<10;i++){
     const at=performance.now();
     r7WorldShot({eye:[eye[0]+i*.025,eye[1],eye[2]],look,time:20+i/24});
     // Same synchronous browser readback in both builds. Not live device FPS.
     canvas.toDataURL('image/jpeg',.9);
     if(i>1)ms.push(performance.now()-at);
    }
    const h=document.querySelector('aside');
    return {ms,volume:JSON.parse(h.dataset.volume),render:JSON.parse(h.dataset.renderPass),jpeg:canvas.toDataURL('image/jpeg',.92).split(',')[1]};
   },{eye,look});
   const name='r'+(11+v)+'-'+quality+'-'+label;
   fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(row.jpeg,'base64'));
   delete row.jpeg;rows.push({name,...row,time:stats(row.ms)});
   console.log(name,rows.at(-1).time,row.render.draws,row.render.triangles);
  }
 }
 // Crossing an authored patch boundary and returning on the same camera path
 // exercises patch pushes/evictions and LOD rebuild uploads as unique events.
 // Timings here include WebGL readback and are not in-motion input-to-photon FPS.
 const v=bases.at(-1);
 await p.goto(v+'?expedition=0&capture=r12&perf=1&volume=low',{waitUntil:'commit',timeout:70000});
 await p.waitForFunction(()=>globalThis.r7WorldShot&&document.querySelector('aside[data-position]'),null,{timeout:90000});
 const seamMotion=await p.evaluate(()=>{
  const zList=[-79,-82,-85,-88,-91,-94,-97,-100,-103,-106,-109,-112,-109,-106,-103,-100,-97,-94,-91,-88,-85,-82,-79],
   rows=[],canvas=document.querySelector('canvas[data-engine]'),a=document.querySelector('aside');
  let prior;
  for(const [i,z] of zList.entries()){
   const t=performance.now();
   r7WorldShot({eye:[-2,3.35,z],look:[-2,1,z-11],time:27+i/24});
   canvas.toDataURL('image/jpeg',.84);
   const {world,foliage}=JSON.parse(a.dataset.renderPass),q={ms:performance.now()-t,z,patch:world.patch,loaded:world.loaded,removed:world.removed,rebuilds:foliage.rebuilds,uploadsTotal:foliage.uploadsTotal};
   if(prior)Object.assign(q,{newPatches:q.loaded-prior.loaded,unloadedPatches:q.removed-prior.removed,rebuilt:q.rebuilds-prior.rebuilds,uploads:q.uploadsTotal-prior.uploadsTotal});
   rows.push(q);prior=q;
  }
  return rows;
 });
 assert.deepEqual(errors,[]);assert.ok(rows.every(q=>q.render.draws>0&&q.render.world.peak<=25));
 fs.writeFileSync(out+'/render-compare.json',JSON.stringify({renderer:'Software WebGL Chromium; browser render + image readback at matched poses, not target-device FPS',rows,seamMotion:{mode:'Explicit observer path through streamed scene, using real production rendering and readback; patch and upload counts are monotonic deltas, not summed snapshot fields.',summary:stats(seamMotion.slice(1).map(q=>q.ms)),rows:seamMotion},errors},null,2));
}finally{await b.close();}
