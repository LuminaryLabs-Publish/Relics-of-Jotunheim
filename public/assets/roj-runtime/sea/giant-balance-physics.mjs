// Reduced-coordinate articulated body for the existing sea encounter.
// Radians, metres, seconds. This does not advance the sea, move the authoritative
// actor root, decide ingress, or affect boat/quest state.
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
const n=x=>Number.isFinite(x)?x:0;
const unit=x=>clip(n(x),0,1);
const sm=x=>{const t=unit(x);return t*t*(3-2*t)};
export const GIANT_STEP=1/120;
const CHANNELS=[
 // [axis, inertia, min, max]. The existing moving bones do not scale or detach.
 ['pitch',3.7,-.48,.58],['roll',3.5,-.32,.32],['twist',3.2,-.24,.24],['sink',4.2,0,32],
 ['armL',1.65,-1.24,1.18],['armR',1.65,-1.24,1.18],['spreadL',1.4,-.94,0],['spreadR',1.4,0,.94],
 ['elbowL',.95,-1.32,.07],['elbowR',.95,-1.32,.07],
 ['hipL',2.9,-.53,.50],['hipR',2.9,-.53,.50],['kneeL',1.65,-.08,.95],['kneeR',1.65,-.08,.95],
 ['ankleL',.57,-.45,.30],['ankleR',.57,-.45,.30]
];
const clampForce=(v,a)=>clip(v,-a,a);
export function makeGiantBalance({pass=28}={}){
 pass=clip(Math.floor(n(pass)),19,28);
 const axes=Object.fromEntries(CHANNELS.map(([id])=>[id,{q:0,v:0}]));
 let carry=0,time=0,stress=0,step=0,side=-1,lock=0,drive=0,held=1,age=0,stand=0,stepCount=0,steppedPrevious=false,phase='neutral',flex=1;
 function reset(){
  for(const a of Object.values(axes)){a.q=0;a.v=0}
  carry=time=stress=step=lock=drive=age=stand=stepCount=0;side=-1;held=1;phase='neutral';steppedPrevious=false;flex=1;
 }
 function tick(dt,s){
  time+=dt;
  const rise=s.state==='rise', strike=s.state==='strike',live=rise||strike,drain=unit(s.drain),
   slope=clampForce(n(s.slope),.85),bank=clampForce(n(s.bank),.85),sink=Math.max(0,-n(s.verticalVelocity)),
   ageTarget=live?1:0,near=unit(s.clearanceGuard??1);
  age+=((rise?sm(n(s.progress)/.42):ageTarget)-age)*(1-Math.exp(-dt*3.1));
  // Stress is the lagged loss of support plus slope; it is not a canned animation clock.
  const load=(live?Math.abs(slope)*.28+Math.abs(bank)*.31+drain*.77+Math.min(.25,sink/132)+(rise?.21:0):0);
  stress+=(Math.min(.99,load)-stress)*(1-Math.exp(-dt*(strike?3.9:2.1)));
  drive+=(sm((drain-.43)/.41)-drive)*(1-Math.exp(-dt*3.2));
  held=(1-drive)*(1-.36*stress);
  if(pass>=21&&live&&held>.27&&stress>.151&&lock<=0&&step===0){
   phase='recover';step=1e-5;stepCount++;side=bank>.047?-1:bank<-.047?1:-side;lock=.30;
  }
  if(lock>0)lock=Math.max(0,lock-dt);
  if(step>0){step+=dt/(1.04+.23*(1-stress));if(step>=1){step=0;lock=.62+.25*(1-stress);}}
  steppedPrevious=step>0;
  flex=pass>=23?1-.84*drive:1;
  const lift=step>0?Math.sin(Math.PI*step)**2:0,reach=step>0?Math.sin(Math.PI*step):0;
  const left=side===-1?lift:0,right=side===1?lift:0;
  const reaction=pass>=20?(stress*.62+Math.abs(slope)*.2):0;
  const spread=pass>=21?stress*(.62+.38*near)+reach*.33:0;
  const brace=(1-drive)*stress;
  const recovery=pass>=22?lift*held:0;
  // One last reflexive extension as support fails, then gravity wins.
  // The peak is determined by the fall, not a global animation keyframe.
  const standRequest=pass>=23&&strike?sm((drain-.35)/.26)*(1-sm((drain-.64)/.22)):0;
  stand+=(standRequest-stand)*(1-Math.exp(-dt*5.4));
  const visual=pass>=24?(.42+.58*near):1;
  const target={
   pitch:age*visual*(.14*reaction-.17*slope+.77*drive-.16*recovery-.27*stand),
   roll:age*visual*(.28*bank + side*(.077*reach+.21*drive)),
   twist:age*visual*(.1*slope+.18*side*recovery-.11*drive*side),
   sink:age*visual*(7*brace+17*drive+7*recovery-7*stand),
   armL:age*visual*(-.46*brace-.79*reach-.48*drive-.33*bank-.45*stand),
   armR:age*visual*(-.42*brace-.64*reach+.04*drive+.33*bank-.27*stand),
   spreadL:age*visual*(-.86*spread-.30*drive),spreadR:age*visual*(.94*spread+.27*drive),
   elbowL:age*visual*(-.48*brace-.45*reach-.19*drive),elbowR:age*visual*(-.42*brace-.29*reach-.32*drive),
   hipL:age*visual*(-.14*brace-.47*left+.16*drive-.08*bank),
   hipR:age*visual*(-.17*brace-.47*right-.03*drive+.08*bank),
   kneeL:age*visual*(.31*brace+.66*left+.44*drive-.24*stand),kneeR:age*visual*(.24*brace+.61*right+.39*drive-.19*stand),
   ankleL:age*visual*(-.25*brace+.24*left-.22*drive),ankleR:age*visual*(-.22*brace+.24*right-.13*drive)
  };
  for(const [id,I,lo,hi] of CHANNELS){
   const a=axes[id], limb=id!=='pitch'&&id!=='roll'&&id!=='twist'&&id!=='sink';
   const k=(limb?36:26)*(pass>=23?(.24+.76*flex):1), d=(limb?11:8)+(pass>=27?.4:0);
   let torque=k*(target[id]-a.q)-d*a.v;
   if(pass>=23&&limb&&drive>.35){const g=(id.startsWith('arm')?1.2:id.startsWith('knee')?.85:.35), sign=id.endsWith('R')?-1:1;
    torque+=drive*visual*(g*Math.sin(.85+3.3*axes.pitch.q+sign*.5*axes.roll.q)-(id.startsWith('spread')?g*.7*a.q:0));
   }
   a.v=clampForce(a.v+torque/I*dt,id==='sink'?40:2.9);a.q+=a.v*dt;
   if(a.q<lo||a.q>hi){a.q=clip(a.q,lo,hi);a.v=0;}
  }
  phase=!live?'neutral':drive>.61?'ragdoll':step>0?'recover':stress>.16?'brace':'idle';
 }
 function snapshot(){
  const v=Object.fromEntries(Object.entries(axes).map(([k,a])=>[k,a.q]));
  return {...v,phase,held,stress,drive,flex,stand,steps:stepCount,step,side,
   plant:[held>.41&&(!steppedPrevious||side!==-1),held>.41&&(!steppedPrevious||side!==1)],
   blend:phase==='neutral'?0:age,seconds:time,maxAngularVelocity:Math.max(...Object.entries(axes).filter(([id])=>id!=='sink').map(([,a])=>Math.abs(a.v)))};
 }
 function advance(dt,s={}){
  // Host may run variable dt; the pose integrator stays deterministic at 120 Hz.
  carry+=clip(n(dt),0,.12);
  while(carry>=GIANT_STEP-1e-12){tick(GIANT_STEP,s);carry-=GIANT_STEP;}
  return snapshot();
 }
 return {advance,snapshot,reset};
}
