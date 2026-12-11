// Constructive fluvial profiles: coherent down-valley surface, asymmetric scour, deposition.
import {octaveNoise} from './kit-noise.js';
import {clamp,smooth} from './r9-terrain-kit.js';
export const riverPasses=[
 {description:'Establish continuous parallel drainage bands',bend:0,width:2.3,depth:1.15,valley:2.05,grade:.60},
 {description:'Replace straight bands with seeded meanders',bend:17},
 {description:'Cut wider valleys and deeper channel beds',width:2.75,depth:1.57,valley:2.7},
 {description:'Vary width along each reach',widthVariation:.57},
 {description:'Add submerged riffles and pools',riffle:.25},
 {description:'Scour outer banks relative to bend curvature',scour:.38},
 {description:'Build gently sloping point-bar deposition',deposition:.30},
 {description:'Widen floodplain near mature reaches',floodplain:.48},
 {description:'Add broad directional fall over world coordinates',grade:1.24},
 {description:'Layer high-frequency sand and gravel variation without blocking flow',micro:.085},
];
const PERIOD=126;
export function createRiverKit(seed,profile){
 const phase=((seed>>>0)%991)*.0041;
 const n=(k,x,z,o)=>octaveNoise((seed+Math.imul(k,104395301))|0,x,z,o);
 function center(x,band=0){
  return band*PERIOD-42+profile.bend*(.72*Math.sin(x*.043+band*1.37+phase)+.27*n(3,x*.022,band*.83,3));
 }
 function section(x,z){
  const guess=Math.round((z+42)/PERIOD)||0;
  let band=guess,c=center(x,band);
  for(const i of [guess-1,guess+1]){const v=center(x,i);if(Math.abs(z-v)<Math.abs(z-c)){band=i;c=v;}}
  const p=center(x+1,band),m=center(x-1,band),slope=(p-m)/2;
  const side=(z-c)/Math.hypot(1,slope),distance=Math.abs(side);
  const section=n(4,x*.022,band*.53,3);
  const width=profile.width+(profile.widthVariation??0)*section;
  const waterHeight=1.25-.16*Math.sin(band*.71)-profile.grade*Math.tanh(x/275);
  const arc=p+m-2*c;
  const outer=clamp(-Math.sign(side)*arc*17,-1,1);
  const ripple=(profile.riffle??0)*n(5,x*.074,band*.72,3);
  const depth=profile.depth+ripple+(profile.scour??0)*Math.max(0,outer);
  const bar=(profile.deposition??0)*Math.max(0,-outer)*smooth(.32,.77,distance/width);
  const micro=(profile.micro??0)*n(6,x*.26,z*.24,3);
  const ratio=distance/width;
  const bed=waterHeight-depth+depth*Math.pow(Math.min(1.8,ratio),1.47)+bar+micro;
  const valley=profile.valley+(profile.floodplain??0)*smooth(-.2,.6,section);
  // Same smoothed shoulder extent for the road approach and the wet-edge sampler.
  const edgeWidth=width*1.07;
  return {band,center:c,distance,width,waterHeight,bed,valley,slope,ratio,bar,edgeWidth};
 }
 return {center,section,period:PERIOD};
}
