import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const base=process.env.BASE_URL??'http://127.0.0.1:4195/', suite=process.argv[2]??'verify', out=process.env.REVIEW_OUT??'artifacts/r7';
mkdirSync(out,{recursive:true});
const r=JSON.parse(readFileSync('public/expedition/r7-placements.json'));
const world=JSON.parse(readFileSync('public/expedition/content.json'));
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:768,height:504}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
const ready=()=>p.waitForFunction(()=>document.querySelector('aside[data-r7][data-position]'),null,{timeout:150000});
const data=async()=>JSON.parse(await p.locator('aside[data-r7]').getAttribute('data-r7'));
const frameJpg=async(id)=>{
 const jpg=await p.evaluate(()=>document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.88).split(',')[1]);
 writeFileSync(out+'/frames-final/'+String(id).padStart(4,'0')+'.jpg',Buffer.from(jpg,'base64'));
};
try{
 if(suite==='verify'){
  const rows=[];await p.setViewportSize({width:448,height:288});
  for(let i=0;i<6;i++){
   await p.goto(base+'?expedition='+i,{waitUntil:'commit',timeout:150000});await ready();
   const expected=Object.fromEntries(Object.entries(r.regions[world.regions[i].id]).map(([k,v])=>[k,v.length]));
   assert.deepEqual(await data(),expected);
   const hud=p.locator('aside[data-r7]'),pos=async()=>(await hud.getAttribute('data-position')).split(',').map(Number);
   const start=await pos();await p.keyboard.down('w');
   try{await p.waitForFunction(z=>Number(document.querySelector('aside[data-r7]').dataset.position.split(',')[2])<z-1.7,start[2],{timeout:85000});}finally{await p.keyboard.up('w');}
   await p.keyboard.press('r');await p.waitForFunction(z=>Math.abs(Number(document.querySelector('aside[data-r7]').dataset.position.split(',')[2])-z)<.2,start[2],{timeout:85000});
   rows.push({id:world.regions[i].id,...expected,keyboardMoveAndReturn:true});
   console.log(rows.at(-1));
  }
  await p.goto(base,{waitUntil:'commit',timeout:120000});await p.waitForFunction(()=>/articulated|Pass/i.test(document.querySelector('#roj-status')?.textContent||''));
  assert.equal(await p.locator('aside[data-r7]').count(),0);assert.deepEqual(errors,[]);
  writeFileSync(out+'/game-browser.json',JSON.stringify({pass:true,areas:rows,arena:true,errors},null,2));
 }
 if(suite==='grid'){
  await p.setViewportSize({width:1304,height:950});
  await p.goto(base+'spruce-review.html?grid=1&pass=11');
  await p.waitForFunction(()=>document.body.dataset.gridReady==='100',null,{timeout:240000});
  const sheet=p.locator('#sheet');await sheet.screenshot({path:out+'/Spruce R7 - 100 variants.png'});
  const distinct=await sheet.evaluate(c=>{
   const ctx=c.getContext('2d'),set=new Set();
   for(let i=0;i<100;i++){let h=2166136261;for(const x of ctx.getImageData(i%10*128+4,Math.floor(i/10)*128+4,119,96).data)h=Math.imul(h^x,16777619);set.add(h);}
   return set.size;
  });
  assert.equal(distinct,100);
  await sheet.click({position:{x:180,y:50}});
  assert.equal(await p.locator('#seed').inputValue(),String(r.regions[world.regions[0].id].spruce[1].asset.seed));
  await p.locator('#snow').focus();await p.keyboard.press('Home');await p.waitForFunction(()=>new URL(location.href).searchParams.get('snow')==='0');
  assert.deepEqual(errors,[]);
  writeFileSync(out+'/spruce-grid.json',JSON.stringify({rendered:distinct,exactSeedRecovered:true,slider:true,errors}));
 }
 if(suite==='stills'){
  for(const [label,extra] of [['Clay','&clay=1'],['PBR','']]){
   await p.goto(base+'spruce-review.html?pass=11&wood=1&join=1'+extra);
   await p.waitForFunction(()=>document.body.dataset.spruceStage==='11');
   await p.locator('#toggle').click();
   for(let a=0;a<5;a++){
    await p.locator('#angle').selectOption(String(a));
    await p.locator('#mount canvas').screenshot({path:out+'/'+label+'-'+a+'.png'});
   }
  }
  assert.deepEqual(errors,[]);
 }
 if(suite==='reel'){
  mkdirSync(out+'/frames-final',{recursive:true});
  let f=0;
  for(const [clip,extra] of [['clay','&clay=1'],['bark','']]){
   await p.goto(base+'spruce-review.html?pass=11&capture=1&wood=1&join=1'+extra);
   await p.waitForFunction(()=>globalThis.r7ReviewShot);
   for(let i=0;i<48;i++){await p.evaluate(t=>r7ReviewShot(t),i/6);await frameJpg(f++);}
   console.log('captured',clip);
  }
  const picks=[['spruce',0],['rock',1],['totem',2],['mountain',0]];
  for(const [kind,idx] of picks){
   await p.goto(base+'?expedition='+idx+'&capture=r7');await ready();
   await p.waitForFunction(()=>globalThis.r7WorldShot);
   const region=r.regions[world.regions[idx].id], candidates=[...region[kind]].sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
   const subject=candidates[kind==='mountain'?2:0];
   for(let i=0;i<66;i++){
    const t=i/65,a=Math.atan2(subject.z,subject.x)+(-.6+.94*t),a2=a+Math.PI;
    let eye,look;
    if(kind==='mountain'){
     const u=Math.atan2(subject.z,subject.x),side=-7+15*t,step=26+t*8;
     eye=[Math.cos(u)*step+Math.sin(u)*side,4.3+3.1*t,Math.sin(u)*step-Math.cos(u)*side];
     look=[subject.x,11.5,subject.z];
    }else{
     const d=(kind==='spruce'?8:kind==='totem'?5.8:4.4)-1.35*t;
     eye=[subject.x+Math.cos(a2)*d,2+.7*t,subject.z+Math.sin(a2)*d];
     look=[subject.x,kind==='rock'?.68:kind==='spruce'?1.9:1.25,subject.z];
    }
    await p.evaluate(v=>r7WorldShot(v),{eye,look});await frameJpg(f++);
   }
   console.log('captured game',kind);
  }
  assert.equal(f,360);assert.deepEqual(errors,[]);
  writeFileSync(out+'/reel-capture.json',JSON.stringify({frames:f,fps:6,duration:60,clips:['clay orbit','PBR orbit','spruce game camera','rock game camera','totem game camera','mountain skyline game camera']}));
 }
}finally{await b.close();}
