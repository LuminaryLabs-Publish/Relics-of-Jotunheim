export const BOUNDARY=154, RISE_TIME=7.25, DRAIN_START=.85, DRAIN_TIME=3.05;
const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
export function offshore({x,z,course='sea'}={}){return course==='sea'&&Number.isFinite(x)&&Number.isFinite(z)&&z>=BOUNDARY}
export function poolAt(state,phase){
 if(state==='rise'){
  const p=smooth(phase/RISE_TIME);
  return {lift:86*p,drain:0,radius:145+8*p,lipY:-52,visible:0};
 }
 if(state==='strike'){
  const d=smooth((phase-DRAIN_START)/DRAIN_TIME);
  return {lift:86*(1-d),drain:d,radius:153,lipY:-52+68*smooth(phase/1.65),visible:smooth((phase-.55)/1.8)};
 }
 return {lift:0,drain:0,radius:153,lipY:-52,visible:0};
}
export function surfaceOffset(x,z,pool){
 if(!pool)return 0;
 const f=Math.hypot(x-pool.x,z-pool.z)/pool.radius;
 const shelf=1-smooth((f-.45)/.58);
 const funnel=(1-smooth((f-.02)/.78))*pool.drain;
 return pool.lift*shelf-48*funnel;
}
export function fallStep({y,dy},surface,dt,hullPitch,drain){
 if(!Number.isFinite(y)||!Number.isFinite(dy))return {y:surface,dy:0};
 const supported=drain<.20;
 if(supported){
  const next=y+(surface-y)*(1-Math.exp(-dt*5));
  return {y:next,dy:(next-y)/Math.max(dt,.001)};
 }
 return { y:y+dy*dt-7.2*dt*dt,dy:dy-14.4*dt };
}
