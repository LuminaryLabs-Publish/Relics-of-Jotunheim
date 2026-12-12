// Visual shoulder for the giant-scale drain. It never changes the encounter,
// the inner 153 m rise, the cut itself or the ordinary small-ship bowl.
export const COAST_SHOULDER=Object.freeze({
 outer:1.10, innerFloor:.47, cutFactor:.94, cutGuard:.018,
 front:.58, back:.64, peak:7.5, startDrain:.22, fullDrain:.84,
 shallowLip:98, fullLip:288
});
const P=COAST_SHOULDER;
const sat=x=>Math.max(0,Math.min(1,x));
const ease=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const f4=x=>{const q=x*x;return q*q};
export function shoulderActivity(i){
 return i?.halfX>2?ease(P.shallowLip,P.fullLip,i.halfZ)*ease(P.startDrain,P.fullDrain,i.drain):0;
}
export function shoulderRadius(x,z,i){
 const h=Math.cos(i.heading),s=Math.sin(i.heading),dx=x-i.x,dz=z-i.z;
 return Math.sqrt(Math.sqrt(f4((h*dx-s*dz)/Math.max(1,i.halfX))+f4((s*dx+h*dz)/Math.max(1,i.halfZ))));
}
export function shoulderBand(r,d){
 const inside=Math.max(P.innerFloor,P.cutFactor*d+P.cutGuard);
 const t=(r-inside)/(P.outer-inside);
 return ease(0,P.front,t)*(1-ease(P.back,1,t));
}
export function shoulderHeight(x,z,i,activity=shoulderActivity(i)){
 return activity>0?-P.peak*activity*shoulderBand(shoulderRadius(x,z,i),i.drain):0;
}
const gl=x=>Number.isInteger(x)?x.toFixed(1):String(x);
export const coastalShoulderGLSL=`
 float coastBand(float r,float drain){
  float inside=max(${gl(P.innerFloor)},${gl(P.cutFactor)}*drain+${gl(P.cutGuard)});
  float u=(r-inside)/(${gl(P.outer)}-inside);
  return smoothstep(0.,${gl(P.front)},u)*(1.-smoothstep(${gl(P.back)},1.,u));
 }
 float coastSlope(float r,float drain){
  float inside=max(${gl(P.innerFloor)},${gl(P.cutFactor)}*drain+${gl(P.cutGuard)});
  float width=${gl(P.outer)}-inside;
  float u=(r-inside)/width;
  float a=clamp(u/${gl(P.front)},0.,1.),b=clamp((u-${gl(P.back)})/(1.-${gl(P.back)}),0.,1.);
  return (6.*a*(1.-a)/${gl(P.front)}-6.*b*(1.-b)/(1.-${gl(P.back)}))/width;
 }
 float coastHeight(float radius,float drain,float activity){
  return -${gl(P.peak)}*activity*coastBand(radius,drain);
 }
`;
