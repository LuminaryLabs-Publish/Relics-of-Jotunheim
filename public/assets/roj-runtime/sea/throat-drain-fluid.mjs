// Reduced radial shallow-water model in the mouth frame. Volumes are normalized
// by the filled cup area/depth; signed interface discharges transfer actual
// liquid between cells. Only the throat boundary removes volume.
export const RING_EDGES=Object.freeze([0,.19,.32,.46,.61,.76,.90,1]);
export const RING_CENTERS=Object.freeze([.085,.252,.388,.532,.683,.829,.949]);
const area=Object.freeze(RING_EDGES.slice(1).map((r,i)=>r*r-RING_EDGES[i]*RING_EDGES[i]));
const LIMIT=1/120, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const fin=(x,f=0)=>Number.isFinite(x)?x:f;
const smooth=x=>{const y=clamp(x);return y*y*(3-2*y)};
export function sampleDrainField(a,r,fallback=0){
 if(!a||a.length!==7)return fallback;
 if(r<=RING_CENTERS[0])return a[0];
 for(let i=1;i<7;i++)if(r<RING_CENTERS[i]){const t=smooth((r-RING_CENTERS[i-1])/(RING_CENTERS[i]-RING_CENTERS[i-1]));return a[i-1]+(a[i]-a[i-1])*t;}
 return a[6];
}
export function makeThroatDrain({coast=false}={}){
 const V=new Float64Array(7),h=new Float64Array(7),q=new Float64Array(6),edge=new Float64Array(8),adv=new Float64Array(7),loss=new Float64Array(7);
 const speed=coast?.92:1,conductance=34*speed*speed,friction=8*speed,outlet=.82*speed,ramp=1.3/speed;
 let elapsed=0,carry=0,swallowed=0;
 function reset(){elapsed=carry=swallowed=0;for(let i=0;i<7;i++){V[i]=area[i];h[i]=1;adv[i]=0;}q.fill(0);edge.fill(0);}
 function tick(dt){
  elapsed+=dt;
  for(let i=0;i<6;i++)q[i]+=(conductance*(h[i]-h[i+1])*RING_EDGES[i+1]-friction*q[i])*dt;
  edge[0]=-outlet*smooth(elapsed/ramp)*Math.sqrt(Math.max(0,h[0]))*dt;
  for(let i=1;i<7;i++)edge[i]=q[i-1]*dt;edge[7]=0;
  for(let i=0;i<7;i++)loss[i]=Math.max(0,-edge[i])+Math.max(0,edge[i+1]);
  for(let i=0;i<7;i++){const donor=edge[i]<0?i:i-1;if(donor>=0&&loss[donor]>V[donor])edge[i]*=V[donor]/loss[donor];}
  swallowed-=edge[0];
  for(let i=0;i<7;i++){
   V[i]=Math.max(0,V[i]+edge[i]-edge[i+1]);h[i]=V[i]/area[i];
   // Advect foam coordinate along the *accepted* discharge, not an unrelated
   // timer. Keep tiny residual film from generating infinite velocity.
   const massFlux=-.5*(edge[i]+edge[i+1])/dt;
   const v=clamp(massFlux/Math.max(.048,2*RING_CENTERS[i]*h[i]),-.38,.52);
   adv[i]+=v*dt;
  }
 }
 function advance(dt){
  carry+=clamp(fin(dt),0,.12);
  while(carry>=LIMIT-1e-12){tick(LIMIT);carry-=LIMIT;}
  return snapshot();
 }
 function snapshot(){
  let remaining=0;for(const v of V)remaining+=v;
  return {h:Array.from(h),adv:Array.from(adv),remaining,swallowed,time:elapsed,
    open:clamp(1-h[0]),inflow:Math.max(0,-edge[0]/LIMIT)};
 }
 reset();
 return {reset,advance,snapshot};
}
