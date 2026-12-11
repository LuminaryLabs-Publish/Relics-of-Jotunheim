import fs from 'node:fs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const data=JSON.parse(fs.readFileSync('public/expedition/content.json','utf8'));
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out='artifacts/r13-world';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const results=[];
try{
 for(const [chapter,region] of data.regions.entries()){
  const p=await browser.newPage({viewport:{width:340,height:224}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
  const read=()=>p.evaluate(()=>{
   const h=document.querySelector('aside[data-survey][data-position]');
   return {survey:JSON.parse(h.dataset.survey),position:h.dataset.position.split(',').map(Number)};
  });
  await p.goto(base+'?expedition='+chapter+'&capture=r13&volume=off',{waitUntil:'commit'});
  await p.waitForFunction(()=>!!document.querySelector('aside[data-survey][data-position]'),null,{timeout:60000});
  const before=await read(),target=before.survey.active, points=region.routes[0].points;
  const xAt=z=>{
   const j=points.findIndex(row=>row[2]<=z);if(j<1)return 0;
   const a=points[j-1],c=points[j];
   return a[0]+(c[0]-a[0])*(z-a[2])/(c[2]-a[2]);
  };
  let side='',start=Date.now();await p.keyboard.down('Shift');await p.keyboard.down('w');
  try{
   for(;;){
    const {position:[x,,z]}=await read();
    if(z<target.z+.72)break;
    const dx=xAt(z-.55)-x,want=dx>.42?'d':dx<-.42?'a':'';
    if(want!==side){if(side)await p.keyboard.up(side);side=want;if(side)await p.keyboard.down(side);}
    assert.ok(Date.now()-start<55000,'stalled approaching '+target.role);
    await p.waitForTimeout(60);
   }
  }finally{await p.keyboard.up('w');await p.keyboard.up('Shift');if(side)await p.keyboard.up(side);}
  if(target.instruction.startsWith('Stand'))await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-survey]').dataset.survey).ready,null,{timeout:12000});
  if(target.instruction.startsWith('Crouch'))await p.keyboard.down('c');
  if(target.instruction.startsWith('Hold E')){
   await p.keyboard.down('e');try{
    await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-survey]').dataset.survey).completed===1,null,{timeout:12000});
   }finally{await p.keyboard.up('e');}
  }else await p.keyboard.press('e');
  await p.waitForFunction(()=>JSON.parse(document.querySelector('aside[data-survey]').dataset.survey).completed===1,null,{timeout:12000});
  if(target.instruction.startsWith('Crouch'))await p.keyboard.up('c');
  const after=await read();
  assert.notEqual(after.survey.active.role,target.role);assert.deepEqual(errors,[]);
  results.push({chapter,id:region.id,first:target,after,errors});console.log('R13 real keyboard',region.id,target.instruction,after.position);
  fs.writeFileSync(out+'/browser-entry-actions.json',JSON.stringify({proof:'Production Chromium; real WASD and first survey interaction in each region (not all surveys completed)',results},null,2));
  await p.close();
 }
}finally{await browser.close();}
