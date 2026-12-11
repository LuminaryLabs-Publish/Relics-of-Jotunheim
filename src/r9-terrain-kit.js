// Absolute-coordinate ground fields. No per-chunk reseeding and no physics-solver claim.
import {octaveNoise,rotatedOctaveNoise} from './kit-noise.js';
export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export const smooth=(a,b,n)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
export const blend=(a,b,t)=>a+(b-a)*t;
export const terrainPasses=[
 {description:'Rolling base field',hills:2.6,octaves:2},
 {description:'Layer regional hills',hills:3.7,octaves:4},
 {description:'Balance negative hollows with broad uplift',uplift:1.15},
 {description:'Sharpen ridge spines',ridge:1.35},
 {description:'Warp ridge orientation across regions',warp:13},
 {description:'Introduce rough shoulders with local slope noise',rough:.52},
 {description:'Add gravel-scale micro-relief away from channel beds',gravel:.29},
 {description:'Fit alluvial shelves into carved valleys',shelf:.44},
 {description:'Feather wet-bank and rock transitions',bankSoftness:1.16},
 {description:'Tie drainage basin shade to eroded slope and leaf litter',dampResponse:.33},
];
export function profileAt(list,pass){
 return Object.assign({},...list.slice(0,pass).map(({description,...data})=>data));
}
export function createTerrainKit(seed,profile){
 const n=(i,x,z,o)=>octaveNoise((seed+Math.imul(i,91815541))|0,x,z,o);
 function raw(x,z){
  const o=profile.octaves,p=profile.warp?n(6,x*.017,z*.018,3)*profile.warp:0;
  const f=n(1,x*.029,z*.025,o),plate=n(2,(x+p)*.006,z*.006,3);
  const fine=n(3,x*.12,z*.13,3),ridge=1-Math.abs(n(4,(x+p)*.036,(z-p)*.031,4));
  return 4.5+profile.hills*f+2.1*plate+(profile.uplift??0)*smooth(-.35,.65,plate)
    +(profile.ridge??0)*Math.pow(ridge,4)
    +(profile.rough??0)*fine*(.5+Math.abs(f))
    +(profile.gravel??0)*(.60*n(5,x*.31,z*.29,2)+.18*rotatedOctaveNoise(seed^1193,x*.23,z*.27,2));
 }
 function derive(x,z,land,river){
  const w=river.width,d=river.distance,rr=d/w;
  const transition=1-smooth(.78,river.valley*(profile.bankSoftness??1),rr);
  const shelf=(profile.shelf??0)*smooth(.95,1.6,rr)*(1-smooth(1.6,2.62,rr));
  const bank=Math.max(land,river.waterHeight+.42)+shelf;
  const groundHeight=blend(bank,river.bed,transition);
  // Lift decays before the outer valley boundary; outside it ground is exactly the base.
  const influence=1-smooth(river.valley*.86,river.valley*1.08,rr);
  const h=blend(land,groundHeight,influence);
  return {groundHeight:h,erosion:Math.max(0,land-h),biome:clamp(.5+.46*n(7,x*.014,z*.013,3)-(profile.dampResponse??0)*influence)};
 }
 return {raw,derive};
}
