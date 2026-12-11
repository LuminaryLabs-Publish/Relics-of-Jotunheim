import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const out=process.env.PLAY_OUT??'artifacts/r20/playthrough',fps=Number(process.env.PLAY_FPS??8),base=process.env.BASE_URL??'http://127.0.0.1:4173/';
const content=JSON.parse(await readFile('public/expedition/content.json','utf8'));
await mkdir(out,{recursive:true});
const scenes=[
 {part:'1',chapter:0,seconds:120,label:'Hearthward: residents, three starter relics, Wayfinder',site:0,opening:true},
 {part:'2',chapter:0,seconds:120,label:'Storm’s Latch: reach and hold to attune',site:1,contextRelic:'hearthseal'},
 {part:'3',chapter:0,seconds:120,label:'Echo Stone: approach, resonate, claim, and return',site:2,contextRelic:'stormglass'},
 {part:'4',chapter:1,seconds:120,label:'Giant Highlands: trail and northern approach',site:0,contextRelic:'waylight'},
 {part:'5',chapter:0,seconds:120,label:'Hearthward hunt and recovery',site:4,hunt:true,contextRelic:'stormglass'}
];
const pick=process.env.PLAY_PART?scenes.filter(v=>v.part===process.env.PLAY_PART):scenes;
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const ctx=await b.newContext({viewport:{width:+(process.env.PLAY_W??480),height:+(process.env.PLAY_H??270)}});
const p=await ctx.newPage(),errors=[];
p.on('pageerror',e=>errors.push(String(e)));
const duration=Number(process.env.PLAY_TEST_SECONDS??0),dry=process.env.PLAY_DRY==='1';
const angle=(x,z)=>Math.atan2(-x,-z);
function softAngle(a,b,max){return a+Math.max(-max,Math.min(max,Math.atan2(Math.sin(b-a),Math.cos(b-a))));}
async function run(scene){
 const first=Date.now(),name=out+'/part-'+scene.part+'.mp4',trail=content.regions[scene.chapter].routes[scene.site].points.map(q=>[q[0],q[2]]),site=content.regions[scene.chapter].sites[scene.site];
 if(scene.contextRelic)await p.addInitScript(({key})=>{const name='roj-expedition-starter-relic-1';if(!localStorage.getItem(name))localStorage.setItem(name,JSON.stringify({owned:[key],active:key}));},{key:scene.contextRelic});
 await p.goto(base+`?review=1&reviewBudget=${process.env.PLAY_BUDGET??1}&expedition=${scene.chapter}&volume=low&aa=fxaa`,{waitUntil:'domcontentloaded',timeout:120000});
 await p.waitForFunction(()=>!!window.rojReview,null,{timeout:120000});
 console.log('Loaded',scene.part,scene.label);
 let state=await p.evaluate(()=>rojReview({seconds:0})),at=1,goal='outbound',phaseAt=0,yaw=0,restarts=0,casts=0;
 const notes=[],samples=[],inputs=new Set(),frames=Math.round((duration||scene.seconds)*fps);
 function note(t,kind,detail){notes.push({t:+t.toFixed(2),kind,detail});}
 const enc=dry?null:spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','veryfast','-pix_fmt','yuv420p','-b:v','230k','-maxrate','310k','-bufsize','620k','-g',String(fps*3),'-movflags','+faststart',name],{stdio:['pipe','inherit','inherit']});
 try{
  for(let i=0;i<frames;i++){
   const t=i/fps,delta=1/fps,command={hold:[],tap:[]},[x,,z]=state.position;
   let target;
   const tap=(k,why)=>{command.tap.push(k);if(why)note(t,why,[+x.toFixed(1),+z.toFixed(1)]);};
   if(scene.opening&&t<23){
    if(Math.abs(t-2)<delta*.45)tap('e','guide');
    if(Math.abs(t-4)<delta*.45)tap('1','bind waylight');
    if(Math.abs(t-6)<delta*.45)tap('g','cast waylight');
    if(Math.abs(t-8)<delta*.45)tap('e','guide');
    if(Math.abs(t-10)<delta*.45)tap('2','bind hearthseal');
    if(Math.abs(t-12)<delta*.45)tap('g','cast hearthseal');
    if(Math.abs(t-14)<delta*.45)tap('e','guide');
    if(Math.abs(t-16)<delta*.45)tap('3','bind stormglass');
    if(Math.abs(t-18)<delta*.45)tap('g','cast stormglass');
    yaw=.30*Math.sin(t*.65);
   }else if(scene.hunt&&t<46){
    if(i<2)tap('j','accept hunt');
    const alive=!['victory','defeat','idle'].includes(state.hunt);
    if(alive&&Math.round(t*fps)%(fps*3)===0)tap('f');
    if(alive&&t%3>1.1&&t%3<1.85)command.hold.push('q');
    if(alive&&Math.round(t*fps)%(fps*11)===fps*4)tap('alt');
    const hx=Number(state.reviewRival?.x),hz=Number(state.reviewRival?.z);
    if(Number.isFinite(hx)&&Number.isFinite(hz)){
     yaw=softAngle(yaw,angle(hx-x,hz-z),.25);
     if(alive&&Math.hypot(hx-x,hz-z)>1.65&&t%3<1.1)command.hold.push('w');
    }
    if(state.hunt==='victory'&&Math.round(t*fps)%(fps*4)===0)tap('e');
    if(scene.hunt&&Math.abs(t-44)<delta*.45){tap('r','recover at camp');restarts++;}
   }else{
    if(goal==='outbound'){
     const distance=Math.hypot(site.x-x,site.z-z);
     if(distance<site.radius-.45){goal='rune';phaseAt=t;note(t,'reached '+site.name,distance);}
     else{
      while(at<trail.length-1&&Math.hypot(trail[at][0]-x,trail[at][1]-z)<1.15)at++;
      target=trail[at];
      if(distance<6)target=[site.x,site.z];
      if(Math.round(t*fps)%(fps*22)===fps*3){tap('g','field magic');casts++;}
     }
    }
    if(goal==='rune'){
     const d=t-phaseAt;
     if(site.mode==='attune'&&d>.4&&d<2)command.hold.push('e');
     if(site.mode==='echo'&&d>.25&&d<.25+delta)tap('g','resonate');
     if(site.mode!=='attune'&&d>.85&&d<.85+delta)tap('e','claim');
     yaw=softAngle(yaw,angle(site.x-x,site.z-z),.18);
     if(d>5){goal='return';at=Math.max(0,trail.length-3);note(t,'rune readback',state.runes);}
    }
    if(goal==='return'){
     if(Math.hypot(x,z)<2.0){goal='loop';phaseAt=t;note(t,'walked back to camp',state.runes);}
     else{
      while(at>0&&Math.hypot(trail[at][0]-x,trail[at][1]-z)<1.25)at--;
      target=trail[at];
     }
    }
    if(goal==='loop'){
     const a=(t-phaseAt)*.44,r=scene.chapter===0?3.1:5.0;
     target=[Math.cos(a)*r,Math.sin(a)*r];
     if(Math.round(t*fps)%(fps*14)===0){tap('g','return magic');casts++;}
     if(Math.round(t*fps)%(fps*24)===fps*12){tap(' ');}
    }
   }
   if(target){
    const dx=target[0]-x,dz=target[1]-z,dist=Math.hypot(dx,dz);
    const to=angle(dx,dz);yaw=softAngle(yaw,to,.19);
    if(dist>.25&&Math.abs(Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw)))<.62)command.hold.push('w');
    if(goal==='return'&&Math.hypot(x,z)>6)command.hold.push('Shift');
   }
   const next=new Set(command.hold),down=[...next].filter(k=>!inputs.has(k)),up=[...inputs].filter(k=>!next.has(k));inputs.clear();for(const k of next)inputs.add(k);
   const result=await p.evaluate(({down,up,tap,delta,yaw,dry})=>{
    const event=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key,bubbles:true}));
    for(const k of up)event('keyup',k);for(const k of down)event('keydown',k);for(const k of tap){event('keydown',k);event('keyup',k);}
    const state=rojReview({seconds:delta,render:!dry,look:[yaw,.23]});
    const c=document.querySelector('#app > canvas');
    return {state,jpeg:dry?'':c.toDataURL('image/jpeg',.89).split(',')[1]};
   },{down,up,tap:command.tap,delta,yaw,dry});
   state=result.state;
   if(i<3)console.log('capture sample',scene.part,i,Date.now()-first,state.position);
   if(enc){const bytes=Buffer.from(result.jpeg,'base64');assert.ok(bytes.length>1000);
   if(!enc.stdin.write(bytes))await once(enc.stdin,'drain');}
   if(i%Math.max(1,Math.round(fps*5))===0){
    samples.push({t,state,goal});
    if(i>0&&i%(fps*15)===0)console.log(scene.part,t,Math.round((Date.now()-first)/1000)+'s wall',JSON.stringify(state.position),goal+' '+state.runes);
   }
  }
  if(enc){enc.stdin.end();const [exit]=await once(enc,'close');assert.equal(exit,0);}
 }finally{if(enc?.exitCode===null)enc.kill();await writeFile(out+'/part-'+scene.part+'.json',JSON.stringify({scene,frames,fps,elapsedWallSeconds:(Date.now()-first)/1000,notes,samples,state,errors,goal,restarts,casts},null,2));}
}
try{for(const scene of pick)await run(scene);assert.deepEqual(errors,[]);}finally{await b.close();}
