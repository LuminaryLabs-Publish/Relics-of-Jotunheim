// Keep recognition state separate from schedules, position, collision, inventory and saves.
const clamp=(p,a,b)=>Math.max(a,Math.min(b,p));
const unit=(x,f)=>Number.isFinite(x)?clamp(x,0,1):f;
const hash=id=>{let x=2166136261;for(const c of String(id)){x^=c.charCodeAt(0);x=Math.imul(x,16777619);}return (x>>>0)/4294967296;};
const roles={
 skadi:{arrival:'Keep to the lanterns until you know these roads.',interruption:'One moment. Which trail are you taking?',returned:'You made it back. Come warm yourself by the fire.'},
 ivar:{arrival:'Come closer if you need something from the forge.',interruption:'Mind the hot work. What do you need?',returned:'Back from the trail? Bring your gear over if it needs work.'},
 yrsa:{arrival:'A new face. There’s room by the hearth.',interruption:'Here, stand out of the way of the door.',returned:'Good. I was about to put the kettle back on.'},
 brand:{arrival:'Keep the lane clear if you can.',interruption:'Go on through. I can wait a moment.',returned:'You’re back. Was the road clear beyond the rise?'}
};
export function createVisit(){
 let leaveTime=null,whenBack=-Infinity,serial=0,last=-Infinity;
 return {advance(now,x,z){
  if(now<last){leaveTime=null;whenBack=-Infinity;serial=0;}last=now;
  const distance=Math.hypot(x,z);
  if(distance>24&&leaveTime===null)leaveTime=now;
  if(distance<15&&leaveTime!==null){
   if(now-leaveTime>=2.5){serial++;whenBack=now;}
   leaveTime=null;
  }
  return {serial,recent:serial>0&&now-whenBack<13,away:leaveTime!==null};
 }};
}
export function createReaction(identity,traits={},pace=''){
 const seed=hash(identity),social=unit(traits.sociability,seed),bold=unit(traits.courage,1-seed);
 const role=roles[identity];
 const style=pace==='forge'?'short-nod':pace==='hearth'?'open-hand':pace==='scout'?'look-up':
    social>=.62?'open-hand':bold>=.52?'look-up':'short-nod';
 let last=-Infinity,inside=false,kind='quiet',until=-1,serial=0,seen=false,starts=0,lastBeat=null;
 return {advance({now,range,speed=0,visit={},busy=false,talking=false,passing=false,hazard=false}){
   if(now<last){inside=seen=false;kind='quiet';until=-1;serial=starts=0;lastBeat=null;}last=now;
   if(range>3.1){inside=false;kind='quiet';}
   if(hazard)return {kind:'quiet',style,gesture:0,attention:0,starts,line:null};
   if(range<=2.5&&!inside){
    inside=true;
    if(visit.recent&&visit.serial>serial){serial=visit.serial;kind='returned';}
    else if(!seen){seen=true;kind=busy||speed>3.7?'interruption':'arrival';}
    else kind='quiet';
    if(kind!=='quiet'){until=now+(style==='open-hand'?1.3:.9);starts++;lastBeat=kind;}
   }
   if((passing||talking&&busy)&&range<=2.7&&kind!=='returned'&&kind!=='interruption'){
     kind='interruption';until=now+.75;starts++;lastBeat=kind;
   }
   const amt=clamp((until-now)/(style==='open-hand'?1.3:.9),0,1);
   const beat=Math.sin(Math.PI*amt)*(style==='open-hand'?.66:style==='look-up'?.35:.23);
   return {kind,style,gesture:beat,attention:beat*(style==='look-up'?.9:.5),starts,lastBeat,line:role?.[kind]??null};
 }};
}
