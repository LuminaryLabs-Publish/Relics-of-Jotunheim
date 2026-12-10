import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {trailEdge,thicketTravel} from '../src/thicket-placement-kit.js';
const base=process.env.BASE_URL??'http://127.0.0.1:4188/',phase=process.argv[2]??'verify',dir='artifacts/r8';
const world=JSON.parse(fs.readFileSync('public/expedition/content.json')).regions;
const layout=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:640,height:400}}),errors=[];
p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error'&&/WebGL|THREE|shader/i.test(e.text()))errors.push(e.text());});
const open=async (idx,capture=false)=>{
 await p.goto(base+'?expedition='+idx+(capture?'&capture=r8':''),{waitUntil:'commit',timeout:130000});
 await p.waitForFunction(()=>document.querySelector('aside[data-thicket][data-position]'),null,{timeout:160000});
};
try{
 if(phase==='verify'){
  const rows=[];
  for(let i=0;i<6;i++){
   await open(i,i!==0);
   const h=p.locator('aside[data-thicket]'),v=JSON.parse(await h.getAttribute('data-thicket')),r=layout[world[i].id];
   assert.equal(v.trees,r.trees.length);assert.equal(v.shrubs,r.shrubs.length);
   const start=+(await h.getAttribute('data-position')).split(',')[2];
   await p.keyboard.down('w');try{await p.waitForFunction(z=>+document.querySelector('aside[data-thicket]').dataset.position.split(',')[2]<z-1.2,start,{timeout:90000});}finally{await p.keyboard.up('w');}
   assert.equal(await h.getAttribute('data-brush'),'1.000');
   await p.keyboard.press('r');await p.waitForFunction(z=>Math.abs(+document.querySelector('aside[data-thicket]').dataset.position.split(',')[2]-z)<.13,start,{timeout:90000});
   if(i===0)await p.screenshot({path:dir+'/Camp and path.png'});
   rows.push({region:world[i].id,...v,walkAndReset:true,normalLiveRendering:i===0});console.log(rows.at(-1));
  }
  // Browser keyboard run through a real brush patch. Freeze only paint, not input, motion or route systems.
  const search=thicketTravel(world[0],layout[world[0].id]),options=[['d',1,0],['a',-1,0],['w',0,-1],['s',0,1]];
  const ray=options.map(([key,x,z])=>({key,x,z,dist:Array.from({length:90},(_,i)=>6+i*.25).find(d=>search(x*d,z*d)<.52)??100})).sort((a,b)=>a.dist-b.dist)[0];
  assert.ok(ray.dist<28);
  await open(0,true);
  await p.keyboard.down(ray.key);const obs=[];
  try{await p.waitForFunction(()=>+document.querySelector('aside[data-thicket]').dataset.brush<.65,null,{timeout:95000});
   for(let i=0;i<3;i++){const h=p.locator('aside[data-thicket]');obs.push({brush:+await h.getAttribute('data-brush'),position:(await h.getAttribute('data-position')).split(',').map(Number)});await p.waitForTimeout(350);}
  }finally{await p.keyboard.up(ray.key);}
  assert.ok(obs.some(x=>x.brush<.65));assert.ok(Math.hypot(obs[0].position[0]-obs.at(-1).position[0],obs[0].position[2]-obs.at(-1).position[2])>.05);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(dir+'/browser.json',JSON.stringify({pass:true,regions:rows,keyboardBrushWalk:obs,errors},null,2));
 }
 if(phase==='reel'){
  // Four 15-second cuts, rendered from the live game camera with its current geometry.
  fs.mkdirSync(dir+'/frames',{recursive:true});let f=0;
  const track=process.env.ONLY_SCENE===undefined?null:+process.env.ONLY_SCENE;
  await p.setViewportSize({width:576,height:360});
  const recipe=[];
  for(const [shot,scene] of [{i:0,mode:'trail'},{i:0,mode:'brush'},{i:1,mode:'canopy'},{i:2,mode:'brush'}].entries()){
   if(track!==null&&track!==shot){f+=48;continue;}
   await open(scene.i,true);
   const region=world[scene.i],r=layout[region.id],travel=thicketTravel(region,r);
   const first=region.routes[0].points;
   const candidates=r.shrubs.filter(v=>Math.hypot(v.x,v.z)>13&&Math.hypot(v.x,v.z)<37&&trailEdge(v.x,v.z,region.routes)>1.7)
    .sort((a,b)=>travel(a.x,a.z)-travel(b.x,b.z)||Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z));
   const props=region.props;
   const canopyIsOpen=focus=>{
    for(let j=0;j<9;j++){const t=j/8,a=Math.atan2(focus.z,focus.x)-.48+t*.97,gap=14-5*t;
     const x=focus.x+Math.cos(a)*gap,z=focus.z+Math.sin(a)*gap;
     if(props.some(p=>Math.hypot(x-p.x,z-p.z)<(p.radius??1)+1.4))return false;
    }return true;
   };
   const focus=scene.mode==='canopy'?(candidates.find(canopyIsOpen)??candidates[0]):candidates[0];
   for(let j=0;j<48;j++){
    const t=j/47;let eye,look;
    if(scene.mode==='trail'){
     const u=Math.min(first.length-3,1+t*Math.min(first.length-4,6)),k=Math.floor(u),a=first[k],n=first[k+1],s=u-k,w=first[k+2];
     eye=[a[0]+(n[0]-a[0])*s,1.95,a[2]+(n[2]-a[2])*s];look=[w[0],1.4,w[2]];
    }else{
     const a=Math.atan2(focus.z,focus.x)-.48+t*.97, gap=scene.mode==='canopy'?14-5*t:3.9-1.85*t;
     eye=[focus.x+Math.cos(a)*gap,scene.mode==='canopy'?10.6-2.3*t:1.55,focus.z+Math.sin(a)*gap];
     look=[focus.x,scene.mode==='canopy'?2.65:1.12,focus.z];
    }
    const path=dir+'/frames/'+String(f).padStart(4,'0')+'.jpg';
    if(track===null&&fs.existsSync(path)){f++;continue;}
    const jpeg=await p.evaluate(v=>{r7WorldShot(v);return document.querySelector('canvas[data-engine]').toDataURL('image/jpeg',.86).split(',')[1];},{eye,look});
    fs.writeFileSync(path,Buffer.from(jpeg,'base64'));f++;
   }
   recipe.push({region:region.id,mode:scene.mode,focus:scene.mode==='trail'?null:focus});console.log('captured',scene);
  }
  assert.equal(f,192);assert.deepEqual(errors,[]);
  fs.writeFileSync(dir+(track===null?'/reel.json':'/reel-retake.json'),JSON.stringify({frames:f,fps:3.2,seconds:60,recipe},null,2));
 }
 if(phase==='grid'){
  await p.goto(base+'scripts/thicket-review.html');await p.setViewportSize({width:1216,height:1040});
  const grids={};
  for(const name of ['spruce','shrub']){
   await p.locator('#kit').selectOption(name);
   await p.waitForFunction(()=>document.body.dataset.done==='review');
   await p.locator('#sheet').screenshot({path:dir+'/'+name+'-views.png'});
   await p.locator('#grid').click();await p.waitForFunction(()=>document.body.dataset.done==='grid',null,{timeout:150000});
   await p.locator('#sheet').screenshot({path:dir+'/'+name+'-100-grid.png'});
   grids[name]=await p.evaluate(()=>reviewRecords);
   assert.equal(grids[name].length,100);
   const distinct=await p.locator('#sheet').evaluate(cv=>{
    const c=cv.getContext('2d'),s=new Set();
    for(let i=0;i<100;i++){let h=2166136261;for(const v of c.getImageData(i%10*120,Math.floor(i/10)*96,120,75).data)h=Math.imul(h^v,16777619);s.add(h);}
    return s.size;
   });
   assert.equal(distinct,100);console.log(name,distinct);
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(dir+'/grid.json',JSON.stringify({pass:true,grids},null,2));
 }
}finally{await b.close();}
