const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const unit=(x,z)=>{const n=Math.hypot(x,z)||1;return {x:x/n,z:z/n};};
export function attackKind(mode){
 return ({'keep-away':'bolt',support:'pulse',burst:'bolt',rush:'charge',orbit:'sweep',bait:'sweep',hold:'pulse'})[mode]??'thrust';
}
export function startEncounter(profile,spawn,boundary){
 return {profile,x:spawn.x,z:spawn.z,home:{...spawn},boundary:{...boundary},elapsed:0,phase:'advance',time:0,duration:0,
  playerHP:100,hp:profile.tactics.health,direction:{x:0,z:-1},speed:0,projectile:null,aim:null,result:'active',landed:0,taken:0,blocked:0,dodged:0,stagger:0,echoProtection:0,lastEvent:'',sequence:0};
}
function phase(s,p,len){s.phase=p;s.time=0;s.duration=len;}
function event(s,label){s.lastEvent=label;s.sequence++;}
function hurt(s,p,strength=1){
 const dodge=!!p.dodging||p.action==='dodge';
 if(dodge){s.dodged++;event(s,'Evaded');return;}
 const facing=-(p.facingX??0)*(p.x-s.x)-(p.facingZ??-1)*(p.z-s.z);
 const guarding=p.blocking&&facing>0;
 const damage=Math.max(1,Math.round(s.profile.tactics.strikeDamage*strength*(guarding?.23:1)*(s.echoProtection>0?.72:1)));
 s.playerHP=Math.max(0,s.playerHP-damage);s.taken+=damage;
 if(guarding)s.blocked++;
 event(s,guarding?'Blocked · '+damage:'Hit · '+damage);
 if(!s.playerHP){s.result='defeat';s.projectile=null;}
}
function walk(s,v,d,ground){
 const r=Math.hypot(s.x-s.boundary.x,s.z-s.boundary.z);
 const candidates=[v,{x:.85*v.x-.52*v.z,z:.52*v.x+.85*v.z},{x:.85*v.x+.52*v.z,z:-.52*v.x+.85*v.z}];
 for(const q of candidates){
  const x=s.x+q.x*d,z=s.z+q.z*d;
  if(Math.hypot(x-s.boundary.x,z-s.boundary.z)>15.5&&Math.hypot(x-s.boundary.x,z-s.boundary.z)>r)continue;
  if(!ground(s.x,s.z,x,z))continue;
  s.x=x;s.z=z;return true;
 }
 return false;
}
function aimDot(s,p){const g=Math.hypot(p.x-s.x,p.z-s.z);return g<.001?1:((p.x-s.x)*s.direction.x+(p.z-s.z)*s.direction.z)/g;}
export function stepEncounter(s,p,dt,ground=()=>true){
 if(s.result!=='active')return s;
 dt=clamp(dt,0,.05);s.elapsed+=dt;s.time+=dt;s.stagger=Math.max(0,s.stagger-dt);s.echoProtection=Math.max(0,s.echoProtection-dt);s.speed=0;
 const t=s.profile.tactics,kind=attackKind(t.mode),range=t.maxRange??t.reach;
 const px=p.x-s.x,pz=p.z-s.z,gap=Math.hypot(px,pz),toward=unit(px,pz);
 if(Math.hypot(p.x-s.boundary.x,p.z-s.boundary.z)>21){s.result='retreat';s.projectile=null;event(s,'You left the trial');return s;}
 if(p.echo&&s.echoProtection<=0){s.echoProtection=3;if(s.phase==='windup'){phase(s,'recovery',.65);s.stagger=.44;}event(s,'Relic echo disrupted the attack');}
 if(p.strike&&gap<=2.72&&(-(p.x-s.x)*(p.facingX??0)-(p.z-s.z)*(p.facingZ??-1))>=-.15&&Math.abs(p.heightDelta??0)<1.65){
  const shielded=!['recovery','charge'].includes(s.phase)&&t.guard>.05;
  const damage=Math.round((s.phase==='recovery'?34:26)*(shielded?1-t.guard*.62:1));
  s.hp=Math.max(0,s.hp-damage);s.landed++;s.stagger=.14;
  event(s,shielded?'Guard chipped':s.phase==='recovery'?'Punish · '+damage:'Strike · '+damage);
  if(!s.hp){s.result='victory';s.projectile=null;phase(s,'fall',.65);return s;}
 }
 if(s.projectile){
  const b=s.projectile,oldX=b.x,oldZ=b.z;
  b.x+=b.dx*b.speed*dt;b.z+=b.dz*b.speed*dt;b.left-=b.speed*dt;
  const dx=b.x-oldX,dz=b.z-oldZ,v=clamp(((p.x-oldX)*dx+(p.z-oldZ)*dz)/(dx*dx+dz*dz||1),0,1);
  if(Math.hypot(p.x-oldX-dx*v,p.z-oldZ-dz*v)<.72){hurt(s,p);s.projectile=null;}
  else if(b.left<=0)s.projectile=null;
  if(s.result!=='active')return s;
 }
 if(s.phase==='advance'){
  s.direction=toward;
  const retreat=t.retreat??0,strafe=t.strafe??0,ideal=t.preferredRange,minimum=t.minRange??0;
  const cycle=Math.floor(s.elapsed/Math.max(1,t.recover+t.windup));
  const side=cycle%2?1:-1, flank={x:-toward.z*side,z:toward.x*side};
  let thrust=gap>ideal?1:gap<Math.max(minimum,ideal*.72)?-retreat:0;
  let slide=strafe*.40;
  if(t.mode==='orbit')slide*=1.65;
  if(t.mode==='hold'){thrust=gap>ideal+2?.56:0;slide*=.25;}
  if(t.mode==='rush'){thrust=gap>ideal?1.25:0;slide*=.3;}
  if(t.mode==='ambush'&&s.landed===0){thrust*=gap>range+2?.4:1.3;}
  if(t.mode==='bait'&&cycle%3===0)thrust=gap<ideal+1?-Math.max(.7,retreat):.35;
  if(t.mode==='support'){slide*=1.25;thrust*=.8;}
  if(!s.projectile&&s.time>Math.max(.25,t.burst??.3)*.65&&gap<=range&&gap>=minimum*.7){
   s.aim={x:p.x,z:p.z};phase(s,'windup',Math.max(.25,t.windup));
  }else if(s.stagger<=0){
   const vx=toward.x*thrust+flank.x*slide,vz=toward.z*thrust+flank.z*slide;
   const speed=Math.min(1.42,Math.hypot(vx,vz))*t.moveSpeed;
   if(speed>.02&&walk(s,unit(vx,vz),speed*dt,ground))s.speed=speed;
  }
 }else if(s.phase==='windup'){
  if(s.time>=s.duration){
   if(kind==='bolt'){
    s.projectile={x:s.x,z:s.z,dx:s.direction.x,dz:s.direction.z,speed:t.mode==='burst'?12:8.5,left:range+1};
    phase(s,'recovery',t.recover);
   }else if(kind==='charge'){
    phase(s,'charge',clamp(t.burst??.4,.24,.64));s.chargeHit=false;
   }else{
    if(kind==='pulse'?gap<=range&&(!p.airborne||gap<range*.46):gap<=range&&aimDot(s,p)>(kind==='sweep'?.25:.75))hurt(s,p);
    phase(s,'recovery',t.recover);
   }
  }
 }else if(s.phase==='charge'){
  const speed=t.moveSpeed*2.25;
  if(walk(s,s.direction,speed*dt,ground))s.speed=speed;
  if(!s.chargeHit&&Math.hypot(p.x-s.x,p.z-s.z)<1.38){hurt(s,p,1.1);s.chargeHit=true;}
  if(s.time>=s.duration)phase(s,'recovery',t.recover);
 }else if(s.phase==='recovery'&&s.time>=s.duration)phase(s,'advance',0);
 return s;
}
