import {seeded} from './relic-quest-state.mjs';
export const INTERIOR_TARGET_SECONDS=1200;
export function pressureSchedule(room){
 const span=INTERIOR_ROOMS[room].minutes*60;
 const fraction=room===3?[.12,.27,.43,.59,.74,.89]:[.13,.31,.49,.67,.85];
 return fraction.map((f,i)=>({at:Math.round(f*span),adds:2+(i+room)%2}));
}
export const INTERIOR_ROOMS=Object.freeze([
 Object.freeze({name:'The Gullet',minutes:4,length:30,glyphs:3,gaps:[],waves:[{adds:3}]}),
 Object.freeze({name:'Rib Vault',minutes:5,length:37,glyphs:0,gaps:[[-10,-12.35],[-15,-17.65],[-20,-22.75]],waves:[{adds:2},{adds:1,boss:'Ribkeeper',hp:9}]}),
 Object.freeze({name:'The Heart Chamber',minutes:5,length:34,glyphs:4,gaps:[],waves:[{adds:4},{adds:2,boss:'Blood Echo',hp:12}]}),
 Object.freeze({name:'Prism Sanctum',minutes:6,length:38,glyphs:0,gaps:[[-11,-13.55],[-18,-20.65]],waves:[{adds:3},{adds:1,boss:'The Last Coil',hp:17},{adds:3,boss:'Last Coil · unbound',hp:9}]})
]);
const glyphs=['Wave','Eye','Bone','Star'];
export function interiorLayout(seed,index){
 const spec=INTERIOR_ROOMS[index];
 if(!spec)throw new RangeError('Unknown Serpent room');
 const r=seeded(seed+571*index),group=Array.from({length:spec.glyphs},(_,i)=>({name:glyphs[i],order:r(),x:[-4.6,4.6,-4.6,4.6][i],z:-6-i*4.55}));
 return {order:[...group].sort((a,b)=>a.order-b.order).map(g=>g.name),group,...spec};
}
export function createSerpentInterior(T,{seed,stage,player,text,prompt,heading,complete,prism,compact=false}){
 const mat=(color,roughness=.8,emissive=0)=>new T.MeshStandardMaterial({color,roughness,emissive,emissiveIntensity:emissive?1:0});
 const flesh=mat(0x593345),damp=mat(0x4d494f,.39),bone=mat(0x8a877e),pool=mat(0x1e756b,.37,0x1a5c50);
 const gold=mat(0x8e7053,.47),glow=mat(0x91dccc,.44,0x5c9f83),rust=mat(0xb5564e,.58,0x902412),dark=mat(0x292337),blue=mat(0x526f96,.42,0x344b82);
 let index=0,plan,room,mobs=[],pedestals=[],donePuzzle=false,cursor=0,wave=0,health=100,jump=0,vy=0,clock=0,attacked=-2,target=null,checkZ=0,prize=null,interval=.0,defeated=0,resets=0;
 let onGate=false,completed=false,gate,acid,roomStart=0,pressure=[],pressureIndex=0,lastAcidHit=-2;
 const stats={rooms:[],bosses:[],glyphs:0,clearedGaps:0,attacks:0};
 let gapKeys=new Set();
 const box=(g,m,x,y,z,a,b,c)=>mesh(g,new T.BoxGeometry(a,b,c),m,x,y,z);
 function mesh(g,geo,material,x,y,z){const o=new T.Mesh(geo,material);o.position.set(x,y,z);g.add(o);return o;}
 function clear(){
  if(!room)return;
  room.removeFromParent();room.traverse(n=>{if(n.isMesh)n.geometry.dispose()});
 }
 function show(){
  if(completed)return;
  heading((index+1)+'/4 · '+plan.name+' · Vitality '+Math.max(0,Math.ceil(health))+'%'+(compact?'': ' · '+plan.minutes+' min chamber'));
  const rhythm=plan.order.length&&!donePuzzle?' · Runes: '+plan.order.join(' → '):'';
  const remaining=compact?0:Math.max(0,Math.ceil(plan.minutes*60-(clock-roomStart)));
 const surge=remaining?' · Tide seal '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'';
 const goal=target?.kind==='rune'?'E · '+target.name:target?.kind==='gate'?onGate?(index===3?'E · Claim the Prism and escape':'E · Enter next chamber'):'Seal closed':mobs.length?'J · Strike nearby enemies': 'WASD · Move';
  prompt(goal+'   |   Space · Jump   |   J · Strike'+surge+rhythm);
 }
 function enter(i){
  clear();index=i;plan=interiorLayout(seed,i);room=new T.Group();stage.add(room);mobs=[];pedestals=[];gapKeys=new Set();donePuzzle=!plan.order.length;cursor=0;wave=0;prize=null;onGate=false;health=100;checkZ=0;roomStart=clock;pressure=compact?[]:pressureSchedule(i);pressureIndex=0;lastAcidHit=-2;player.position.set(0,0,0);jump=0;vy=0;
  const rng=seeded(seed+i*1733);
  let tail=3;
  for(const [a,b] of plan.gaps){
   const hi=Math.max(a,b),lo=Math.min(a,b);
   box(room,damp,0,-.21,(tail+hi)/2,13,.40,tail-hi);
   box(room,pool,0,-.72,(hi+lo)/2,13,.14,hi-lo);
   for(const z of [hi,lo])box(room,glow,0,.012,z,12,.038,.11);
   tail=lo;
  }
  box(room,damp,0,-.21,(tail-plan.length-2)/2,13,.40,tail+plan.length+2);
  for(const x of [-6.8,6.8]){
   box(room,flesh,x,1.8,(-plan.length+4)/2,.6,3.7,plan.length+6);
   for(let j=0;j<10;j++){
    const zz=-j*(plan.length+1)/9;
    if(x<0)mesh(room,new T.TorusGeometry(6.47,.09+.14*rng(),7,16),bone,0,-2.85,zz);
    mesh(room,new T.SphereGeometry(.19+.12*rng(),12,7),glow,x*.91,1.17,zz);
   }
  }
  for(let j=0;j<14;j++){
   const x=(rng()-.5)*11,z=-3-rng()*(plan.length-5);
   if(plan.gaps.some(([a,b])=>z<a&&z>b))continue;
   const o=mesh(room,new T.SphereGeometry(.2+rng()*.24,10,8),flesh,x,-.02,z);
   o.scale.set(1,.39,1.42);
  }
  for(let i=0;i<plan.group.length;i++){
   const q=plan.group[i];
   const totem=mesh(room,new T.CylinderGeometry(.33,.48,1.05,9),gold,q.x,.51,q.z);
   const mark=mesh(room,new T.TorusGeometry(.26+i*.047,.049,8,20),blue,q.x,1.14,q.z+.11);
   pedestals.push({...q,mark,totem});
  }
  acid=box(room,rust,0,.036,-plan.length+5,11.8,.025,1.05);acid.visible=false;
  gate=mesh(room,new T.TorusGeometry(1.5,.095,12,40),rust,0,1.44,-plan.length);
  box(room,dark,0,-.09,-plan.length+.3,3.1,.16,1.6);
  if(index===3){prize=prism();prize.scale.setScalar(1.34);prize.position.set(0,.28,-plan.length+.44);prize.visible=false;room.add(prize);}
  text(plan.order.length?'Read the rune order, then touch the stones in sequence.':'Follow the lit edges. Jump over the wet gaps and clear the chamber.');
  if(!plan.order.length&&!plan.gaps.length)spawn();
  show();
 }
 function spawnWave(w){
  const positions=Array.from({length:w.adds},(_,i)=>[-3+i*2.15,-plan.length+4.6+i*.85]);
  const spawnOne=(x,z,boss,hp)=>{
   const g=new T.Group();g.position.set(x,0,z);room.add(g);
   const s=boss?1.7:1;
   const body=mesh(g,new T.SphereGeometry(s*.47,16,11),boss?blue:rust,0,s*.62,0);body.scale.set(1,1.25,.79);
   mesh(g,new T.SphereGeometry(s*.22,12,10),bone,0,s*1.22,.14);
   for(const side of [-1,1]){
    const claw=mesh(g,new T.ConeGeometry(s*.175,s*.65,8),bone,side*s*.47,s*.66,.21);
    claw.rotation.x=Math.PI/2;claw.rotation.z=side*.41;
   }
   const halo=mesh(g,new T.TorusGeometry(.56*s,.03,8,20),boss?glow:gold,0,.044,0);halo.rotation.x=Math.PI/2;
   return {root:g,boss,hp,maximum:hp,hitAt:-2,tell:clock,origin:z,halo};
  };
  for(const [x,z] of positions)mobs.push(spawnOne(x,z,null,w.pressure?2:3));
  if(w.boss)mobs.push(spawnOne(0,-plan.length+4.6,w.boss,w.hp));
  text(w.boss?w.boss+' has awakened. Strike between lunges.':w.pressure?'A tide pulse woke more of the brood.':'The chamber stirs. Clear this wave.');
 }
 function spawn(){
  if(mobs.length||wave>=plan.waves.length)return;
  spawnWave(plan.waves[wave++]);
 }
 function resetAtCheckpoint(death){
  resets++;
  if(death){enter(index);text('You fell. The chamber has reset.');return;}
  player.position.set(0,0,checkZ);jump=0;vy=0;health=Math.max(1,health-12);text('The current pushed you back to the last safe ledge.');
 }
 function key(k){
  if(completed)return;
  if(k===' '&&jump<.002){jump=.003;vy=6.8;return;}
  if(k==='j'){
   if(clock-attacked<.33)return;attacked=clock;stats.attacks++;
   const near=mobs.map(m=>[m,m.root.position.distanceTo(player.position)]).sort((a,b)=>a[1]-b[1])[0];
   if(!near||near[1]>(near[0].boss?2.6:2.15)){text('Get closer to land the strike.');return;}
   const m=near[0];m.hp--;m.root.scale.setScalar(.92);m.hitAt=clock;
   if(m.hp<=0){health=Math.min(100,health+(m.boss?22:9));if(m.boss)stats.bosses.push(m.boss);defeated++;m.root.removeFromParent();m.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()});mobs=mobs.filter(x=>x!==m);}
   else text((m.boss??'Broodling')+' · '+m.hp+'/'+m.maximum);
   return;
  }
  if(k!=='e'||!target)return;
  if(target.kind==='rune'&&!donePuzzle){
   if(plan.order[cursor]===target.name){
    target.mark.material=glow;cursor++;stats.glyphs++;
    if(cursor===plan.order.length){donePuzzle=true;spawn();}
    else text('Rune found. Next: '+plan.order[cursor]+'.');
   }else{
    cursor=0;for(const p of pedestals)p.mark.material=blue;
    text('Wrong rune. The sequence reset.');
   }
  }
  if(target.kind==='gate'&&onGate){
   stats.rooms.push(plan.name);
   if(index<3)enter(index+1);else{completed=true;complete();}
  }
 }
 function tick(dt,x,z,camera){
  clock+=dt;interval+=dt;
  if(completed)return;
  const p=player.position, moving=!!(x||z);
  if(moving){const q=dt*4.85/Math.hypot(x,z);p.x=T.MathUtils.clamp(p.x+x*q,-5.9,5.9);p.z=T.MathUtils.clamp(p.z+z*q,-plan.length+.35,2);player.rotation.y=Math.atan2(x,z);}
  if(jump>0||vy>0){jump+=vy*dt;vy-=13.5*dt;if(jump<=0){jump=0;vy=0;}}
  const gap=plan.gaps.find(([a,b])=>p.z<a&&p.z>b);
  if(gap&&jump<.001)resetAtCheckpoint(false);
  for(const [a,b] of plan.gaps)if(p.z<b-.15&&!gapKeys.has(a)){gapKeys.add(a);stats.clearedGaps++;checkZ=b-.40;}
  player.position.y=jump;
  if(donePuzzle&&(!plan.gaps.length||gapKeys.size===plan.gaps.length)){
   const local=clock-roomStart;
   if(!mobs.length&&wave<plan.waves.length)spawn();
   if(!mobs.length&&pressure[pressureIndex]?.at<=local){
    spawnWave({adds:pressure[pressureIndex++].adds,pressure:true});
   }
   if(!mobs.length&&wave===plan.waves.length&&pressureIndex===pressure.length&&(compact||local+1e-6>=plan.minutes*60)){onGate=true;gate.material=glow;if(prize)prize.visible=true;}
  }
  if(!compact&&!onGate){
   const local=clock-roomStart, band=Math.floor(local/9), t=local-band*9, z=-plan.length+3+(band*17%9)*.72;
   acid.position.z=z;acid.visible=t>5.4;acid.material=t>7.15?rust:gold;
   if(t>7.15&&Math.abs(p.z-z)<.6&&jump<.35&&clock-lastAcidHit>.8){
    lastAcidHit=clock;health=Math.max(1,health-6);text('Acid pulse. Jump or leave the glowing lane.');
   }
  }
  for(const m of mobs){
   m.root.scale.lerp(new T.Vector3(1,1,1),.20);
   const dx=p.x-m.root.position.x,dz=p.z-m.root.position.z,d=Math.hypot(dx,dz),range=m.boss?1.42:1.08;
   if(d>range&&d<11.5&&p.z<m.origin+10){const travel=dt*(m.boss?1.65:2.22)/d;m.root.position.x+=dx*travel;m.root.position.z+=dz*travel;m.root.rotation.y=Math.atan2(dx,dz);}
   const cycle=m.boss?1.75:1.39;
   if(m.boss)m.halo.material=d<2.4&&clock-m.tell>cycle-.56?rust:glow;
   if(d<range&&clock-m.tell>cycle&&clock-m.hitAt>.21){
    m.tell=clock;if(jump>=.44)continue;
    health-=m.boss?9:2.75;
    if(health<=0){resetAtCheckpoint(true);break;}
   }
  }
  const closest=pedestals.filter(q=>!donePuzzle).map(q=>[q,Math.hypot(q.x-p.x,q.z-p.z)]).sort((a,b)=>a[1]-b[1])[0];
  if(closest&&closest[1]<1.70)target=Object.assign(closest[0],{kind:'rune'});
  else if(Math.hypot(p.x,p.z+plan.length)<2.25)target={kind:'gate'};
  else target=null;
  if(interval>.06){interval=0;show();}
  camera.position.set(p.x+2.05,6.9,p.z+8.4);camera.lookAt(p.x,.70,p.z-1.9);
 }
 enter(0);
 return {tick,key,snapshot:()=>({room:index,plan:{name:plan.name,length:plan.length,order:plan.order,group:plan.group,gaps:plan.gaps,waves:plan.waves},mobs:mobs.map(m=>({boss:m.boss,x:m.root.position.x,z:m.root.position.z,hp:m.hp})),wave,onGate,progress:cursor,health,defeated,resets,jump,stats:structuredClone(stats),prizeVisible:!!prize?.visible,heading:target?.kind,roomTime:clock-roomStart,required:compact?0:plan.minutes*60,pressureIndex,pressureCount:pressure.length})};
}
