import {COAST_SHOULDER,shoulderRadius} from './coastal-shoulder.mjs';
import {RISE_TIME,smooth} from './pool-attack.mjs';

// Measured full aperture in the giant encounter. This world-fixed outer zone
// is only a presentation cue; the 153 m lift and capture keep their own inputs.
export const COAST_RISE=Object.freeze({
 x:-72.00955,z:286.56480,halfX:400,halfZ:340,heading:Math.PI+.16,
 inside:.37,crown:.62,roll:.89,edge:1.10,lift:8,
 crossStart:.25,crossSeconds:2.4,wetPad:.075
});
const P=COAST_RISE,D=COAST_SHOULDER;
export function coastRiseProgress(state,phase){
 if(state==='rise')return smooth(phase/RISE_TIME);
 return state==='strike'?1-smooth((phase-P.crossStart)/P.crossSeconds):0;
}
export function coastRiseBand(radius){
 return smooth((radius-P.inside)/(P.crown-P.inside))*(1-smooth((radius-P.roll)/(P.edge-P.roll)));
}
export function coastRiseWet(radius,drain){
 return drain>0?smooth((radius-(D.cutFactor*drain+D.cutGuard))/P.wetPad):1;
}
export function coastRiseHeight(x,z,energy,intake){
 if(!(energy>0))return 0;
 const band=coastRiseBand(shoulderRadius(x,z,P));
 return P.lift*energy*band*(intake?.halfX>2?coastRiseWet(shoulderRadius(x,z,intake),intake.drain):1);
}
const gl=x=>Number.isInteger(x)?x.toFixed(1):String(x);
export const coastRiseGLSL=`
 float riseWorldRadius(vec2 water){
  return r50rad(mat2(${gl(Math.cos(P.heading))},${gl(Math.sin(P.heading))},${gl(-Math.sin(P.heading))},${gl(Math.cos(P.heading))})*(water-vec2(${gl(P.x)},${gl(P.z)}))/vec2(${gl(P.halfX)},${gl(P.halfZ)}));
 }
 float riseOuterBand(float radius){
  return smoothstep(${gl(P.inside)},${gl(P.crown)},radius)*(1.-smoothstep(${gl(P.roll)},${gl(P.edge)},radius));
 }
 float riseWet(float radius,float depth){
  float lip=${gl(D.cutFactor)}*depth+${gl(D.cutGuard)};
  return depth>0.?smoothstep(lip,lip+${gl(P.wetPad)},radius):1.;
 }
 float riseOuterHeight(float radius,float strength,float oral,float depth){
  return ${gl(P.lift)}*strength*riseOuterBand(radius)*riseWet(oral,depth);
 }
`;
