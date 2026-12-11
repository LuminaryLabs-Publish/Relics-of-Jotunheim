/**
 * Local-space sailing controller. Metres, seconds, radians.
 * Forward is +Z at heading = 0. Positive helm turns to port (+X from this camera).
 * Callers own timers, encounter triggers, input capture and networking.
 */
export const HELM_R50=Object.freeze({
 topSpeed:16,
 initialSailAcceleration:1.72,
 linearWaterFriction:.085,
 quadraticWaterFriction:.0062,
 authorityHalfSpeed:4.8,
 maxYawRate:.455,
 maxInputFrame:.25,
 maxDisturbanceLoss:.26,
 maxHeel:.251,
});
const P=HELM_R50;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
const internalStep=1/80, stillSpeed=.017;
const logCosh=x=>x+Math.log1p(Math.exp(-2*x))-Math.LN2;
function speedStep(v,dt,on){
 if(dt<=0)return {v,s:0};
 if(on){
  // Exact solution of v' = sail * (1 - (v/vmax)^2).
  if(v>=P.topSpeed-2e-10)return {v:P.topSpeed,s:P.topSpeed*dt};
  const k=P.initialSailAcceleration/P.topSpeed;
  const g=Math.atanh(v/P.topSpeed),end=g+k*dt;
  return {v:P.topSpeed*Math.tanh(end),s:Math.max(0,P.topSpeed/k*(logCosh(end)-logCosh(g)))};
 }
 if(v<stillSpeed)return {v:0,s:0};
 // Exact coast with separate linear and quadratic drag. Never add passive propulsion.
 const a=P.linearWaterFriction,b=P.quadraticWaterFriction;
 const lost=-Math.expm1(-a*dt),factor=1+b*v/a*lost;
 const w=v*(1-lost)/factor;
 return {v:w<stillSpeed?0:w,s:Math.log1p(b*v/a*lost)/b};
}
function rudderAt(speed,turn,penalty){
 const r=speed/(P.authorityHalfSpeed+speed);
 // Continuous loss of leverage approaching still water; no pivot at rest.
 return turn*r*(.74+.26*r)*(1-P.maxDisturbanceLoss*penalty);
}
export function stepHelm(state={},input={},dt=0,options={}){
 let x=finite(state.x),z=finite(state.z),heading=wrap(finite(state.heading)),v=clamp(finite(state.vel),0,P.topSpeed),travel=0;
 const t=clamp(finite(dt),0,P.maxInputFrame);
 const turn=(input.left===true?1:0)-(input.right===true?1:0);
 const thrust=input.thrust===true,penalty=clamp(finite(options.disturbance),0,1);
 const count=Math.ceil(t/internalStep),h=count?t/count:0;
 for(let i=0;i<count;i++){
  const out=speedStep(v,h,thrust);
  const mid=speedStep(v,h*.5,thrust).v;
  const yaw=P.maxYawRate*rudderAt(mid,turn,penalty)*h;
  if(out.s>0){
   // Mid-angle travel is corrected to the chord of a turn rather than a straight snap.
   const q=yaw*.5, distance=out.s*(Math.abs(q)>1e-8?Math.sin(q)/q:1);
   x+=Math.sin(heading+q)*distance;z+=Math.cos(heading+q)*distance;
  }
  travel+=out.s;heading=wrap(heading+yaw);v=out.v;
 }
 const rudder=rudderAt(v,turn,penalty);
 const heel=clamp(-Math.atan((v*P.maxYawRate*rudder)/9.81)*.92,-P.maxHeel,P.maxHeel)||0;
 return {x,z,heading,vel:v,travel,rudder:rudder||0,heel};
}
