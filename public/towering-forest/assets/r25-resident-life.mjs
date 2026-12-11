// Presentation/intent kit for an existing resident, not a new population or navigation authority.
// All positions are in XZ world metres and all times are in simulation seconds.
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const toward=(a,b)=>Math.atan2(a.x-b.x,a.z-b.z); // Three.js local -Z
const weave=(a,b,amount)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*amount;
const cleanAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const normal=(v,fallback=.5)=>Number.isFinite(v)?clamp(v,0,1):fallback;
const keyOf=p=>p.id??Math.round(p.x*25)+':'+Math.round(p.z*25);
function stable01(id){
 let h=2166136261;
 for(const ch of String(id)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}
 return (h>>>0)/4294967296;
}
const duty=new Set(['work','eat','rest','socialize','social','sleep','home','dwell']);
const social=new Set(['socialize','social','eat']);
const scripted=new Set(['talk','talking','recoil','inspect-magic','make-way']);
const lookAt=(a,b,or)=>valid(b)&&distance(a,b)>.025?toward(a,b):or;

export function createResidentLife(identity=''){
 const temperament=stable01(identity);
 let lastPosition=null,lastTime=null,clock=0;
 let mode='idle',routeKey=null,routeStep=0,phase=temperament*2*Math.PI,heading=null;
 let stride=0,gesture=0,attention=0,eventUntil=0,quietUntil=0;
 let passing=false,arrivedSince=0,interactions=0;
 function resetTransient(){
  lastPosition=null;lastTime=null;clock=0;
  mode='idle';routeKey=null;routeStep=0;heading=null;
  phase=temperament*2*Math.PI;stride=gesture=attention=0;
  eventUntil=quietUntil=arrivedSince=interactions=0;passing=false;
 }
 function advance({dt=0,time,resident={},position,player=null,intent='idle',target=null,waypoints=null,magic=null,baseSpeed=1,heading:givenHeading=0}={}){
  if(!valid(position))throw new TypeError('resident position must contain finite x,z');
  const raw=Number.isFinite(dt)?Math.max(0,dt):0,elapsed=clamp(raw,0,.4);
  const now=Number.isFinite(time)?time:clock+elapsed;
  if(lastTime!==null&&now<lastTime-1e-6)resetTransient();
  clock=now;lastTime=now;
  if(heading===null)heading=Number.isFinite(givenHeading)?givenHeading:0;
  const reactionSpeed=clamp(Number.isFinite(baseSpeed)?baseSpeed:1,.25,2.35);
  const travelled=lastPosition?distance(position,lastPosition):0;
  const motion=elapsed>0&&travelled<2.5?travelled/elapsed:0;
  lastPosition={x:position.x,z:position.z};
  if(travelled>=2.5){routeStep=0;passing=false;mode='idle';}
  const p=resident.profile??resident.traits??resident.r?.profile??resident.r?.traits??resident.r??resident;
  const sociability=normal(p.sociability,.35+temperament*.3), courage=normal(p.courage,temperament);
  const body=valid(player)?player:null;
  const range=body?distance(body,position):Infinity;
  const playerSpeed=body?Math.hypot(Number(body.vx)||0,Number(body.vz)||0):0;
  const hazard=valid(magic)&&magic.active!==false&&distance(magic,position)<(magic.radius??2.8);
  const desired=valid(target)?target:null, dutyKey=desired?keyOf(desired):null;
  const rp=Array.isArray(waypoints)?waypoints:null;
  if(routeKey!==dutyKey){routeKey=dutyKey;routeStep=0;arrivedSince=now;}
  let goal=null;
  if(desired&&distance(position,desired)>.38){
   // The path callback is authoritative. Never invent a straight shortcut around
   // a missing segment. Resume the same route index after a player interruption.
   if(rp&&rp.length){
    while(routeStep<rp.length&&(!valid(rp[routeStep])||distance(position,rp[routeStep])<.33))routeStep++;
    goal=routeStep<rp.length?rp[routeStep]:desired;
   }else goal=desired;
  }
  let face=goal,pace=goal?reactionSpeed:0, label=goal?'walking':duty.has(intent)?intent:'dwell';
  if(goal)arrivedSince=now;
  const stopped=!goal||motion<.12;
  // A moving player only wins the right of way when actually coming toward the
  // resident. Hysteresis prevents on/off oscillation near the threshold.
  if(!passing&&body&&range<2.15&&playerSpeed>.45&&range>.04){
   const dot=((position.x-body.x)*(body.vx??0)+(position.z-body.z)*(body.vz??0))/(range*playerSpeed);
   if(dot>.68){passing=true;eventUntil=now+.5;}
  }
  if(passing&&(range>2.55||(playerSpeed<.2&&now>=eventUntil)))passing=false;
  if(scripted.has(intent)){
   label=intent;if(intent==='talk'||intent==='talking'){goal=null;pace=0;face=body;}
   else face=hazard?magic:body;
  }else if(hazard){
   label=courage>.55?'inspect-magic':'recoil';face=magic;
   // Give the existing collision solver its target rather than moving through walls.
   goal=null;pace=0;
  }else if(passing){
   label='yield';face=body;pace=0;goal=null;
  }else if(body&&stopped&&playerSpeed<.45&&range<1.62+sociability*.30&&now>=quietUntil&&now-arrivedSince>.45){
   mode='acknowledge';eventUntil=now+.65+sociability*.55;quietUntil=now+3.2+temperament*3.8;interactions++;
  }
  if(mode==='acknowledge'&&!passing&&!hazard&&!scripted.has(intent)&&now<eventUntil&&range<2.4){
   label='acknowledge';face=body;pace=0;goal=null;
  }
  if(mode==='acknowledge'&&now>=eventUntil)mode='idle';
  if(!face&&body&&range<3.2&&stopped&&intent!=='sleep')face=body;

  const nextFacing=lookAt(position,face,heading);
  heading=weave(heading,nextFacing,1-Math.exp(-elapsed*(label==='yield'?4.8:6.6)));
  const walking=motion>.12?clamp(motion/Math.max(.65,reactionSpeed),.18,1):goal&&pace>0?.20:0;
  const nextStride=walking;
  phase=(phase+elapsed*(walking>.09?Math.max(1.7,motion*5.45):1.15))%(2*Math.PI);
  let nextGesture=0;
  if(label==='acknowledge'){
   const fraction=clamp((eventUntil-now)/( .65+sociability*.55),0,1);
   nextGesture=(.45+.4*sociability)*Math.sin(Math.PI*fraction);
  }else if(label==='talk'||label==='talking'||social.has(label)){
   // Readable, asymmetrical beat with long gaps at a fixed individual phase.
   const beat=((now+temperament*4)%3.65)/3.65;
   nextGesture=beat<.32?(.28+.52*sociability)*Math.sin(Math.PI*beat/.32):0;
  }else if(label==='work'&&walking<.2){
   const beat=((now+temperament*2)%2.2)/2.2;
   nextGesture=beat<.44?.52*Math.sin(Math.PI*beat/.44):0;
  }
  const ease=1-Math.exp(-elapsed*7.2);
  stride+=(nextStride-stride)*ease;
  gesture+=(nextGesture-gesture)*ease;
  attention+=((face?clamp(cleanAngle(nextFacing-heading),-1,1):0)-attention)*ease;
  return {goal,pace,heading,stance:label,routeStep,
   motion:{phase,stride,gesture,attention},interactions};
 }
 return {advance,reset:resetTransient,snapshot:()=>({routeKey,routeStep,interactions,passing})};
}
