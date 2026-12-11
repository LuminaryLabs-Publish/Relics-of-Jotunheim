// Seeded bind-space shape. The same monotone map moves the neutral skin, welded
// clothing, joints and eyes. Motion/terrain authority remains with the player.
import {ANATOMY,createAnatomicalSurface} from './anatomical-surface.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function hash(s){
 let h=2166136261;for(const c of String(s))h=Math.imul(h^c.codePointAt(0),16777619);
 // Avalanche adjacent visible seed numbers instead of making their widths
 // drift by near-identical values in the same decimal block.
 h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
 return (h^(h>>>16))>>>0;
}
const neutralKnots=[0,ANATOMY.ankleY,ANATOMY.kneeY,ANATOMY.hipY,1.38,ANATOMY.headY,ANATOMY.height];
function blend(y,a,b){
 const t=clamp((y-a)/(b-a),0,1);
 return [t*t*(3-2*t),6*t*(1-t)/(b-a)];
}
export function describeR16Player(seed){
 const key=String(seed);
 const factor=(tag,lo,hi)=>mix(lo,hi,hash('r16/fighter/'+tag+'/'+key)/4294967296);
 const leg=factor('leg-body-balance',-.040,.040), torso=factor('torso-body-balance',-.035,.035);
 const overall=factor('standing-stature',.969,1.032);
 const scales=[factor('foot-height',.958,1.043),overall*(1+leg)*factor('tibia',.963,1.037),overall*(1+leg)*factor('femur',.966,1.034),
  overall*(1+torso)*factor('pelvis-trunk',.964,1.037),overall*(1+torso)*factor('rib-neck',.968,1.032),factor('head-height',.953,1.046)];
 const heights=[0];for(let i=0;i<scales.length;i++)heights.push(heights[i]+(neutralKnots[i+1]-neutralKnots[i])*scales[i]);
 const width=[factor('hip-width',.916,1.085),factor('shoulder-width',.900,1.111),factor('face-width',.950,1.057)];
 const depth=[factor('leg-depth',.942,1.083),factor('rib-depth',.900,1.103),factor('face-depth',.944,1.063)];
 return Object.freeze({key,height:heights.at(-1),pelvisScale:width[0],shoulderScale:width[1],
  headWidthScale:width[2],legLength:heights[3]-heights[1],torsoLength:heights[5]-heights[3],
  widths:Object.freeze(width),depths:Object.freeze(depth),scales:Object.freeze(scales),heights:Object.freeze(heights)});
}
function transforms(variant,y){
 let k=0;while(k<variant.scales.length-1&&y>neutralKnots[k+1])k++;
 const from=neutralKnots[k],to=neutralKnots[k+1],length=to-from,delta=variant.scales[k];
 const edgeA=k===0?delta:(variant.scales[k-1]+delta)*.5;
 const edgeB=k===variant.scales.length-1?delta:(variant.scales[k+1]+delta)*.5;
 const t=(y-from)/length;
 let Y,yScale;
 if(t<0){Y=variant.heights[k]+(y-from)*edgeA;yScale=edgeA;}
 else if(t>1){Y=variant.heights[k+1]+(y-to)*edgeB;yScale=edgeB;}
 else{
  // Hermite segment joins are C1 and comfortably monotone at these ranges.
  Y=variant.heights[k]+length*(t*t*(3-2*t)*delta+t*(1-t)*(1-t)*edgeA-t*t*(1-t)*edgeB);
  yScale=6*t*(1-t)*delta+(1-4*t+3*t*t)*edgeA+(3*t*t-2*t)*edgeB;
 }
 const [b,bD]=blend(y,1.11,1.65),[f,fD]=blend(y,1.83,2.015);
 const axis=values=>{
  const main=mix(values[0],values[1],b), dv=(values[1]-values[0])*bD;
  return [mix(main,values[2],f),(1-f)*dv+(values[2]-main)*fD];
 };
 const [sx,dx]=axis(variant.widths),[sz,dz]=axis(variant.depths);
 return {Y,yScale,sx,dx,sz,dz};
}
export function projectR16PlayerLandmark(variant,x,y,z){
 const {Y,sx,sz}=transforms(variant,y);
 return [x*sx,Y,z*sz];
}
export function createR16PlayerSurface(seed,base=createAnatomicalSurface()){
 const variant=describeR16Player(seed),n=base.positions.length;
 const positions=new Float32Array(n),normals=new Float32Array(n),originalWorld=new Map(),fittedWorld=new Map();
 for(let i=0;i<n;i+=3){
  const [x,y,z]=[base.positions[i],base.positions[i+1],base.positions[i+2]];
  const {Y,yScale,sx,dx,sz,dz}=transforms(variant,y);
  positions[i]=x*sx;positions[i+1]=Y;positions[i+2]=z*sz;
  // Solve J-transpose times new normal = old normal for this triangular map.
  const nx=base.normals[i]/sx,nz=base.normals[i+2]/sz;
  const ny=(base.normals[i+1]-x*dx*nx-z*dz*nz)/yScale,L=Math.hypot(nx,ny,nz)||1;
  normals[i]=nx/L;normals[i+1]=ny/L;normals[i+2]=nz/L;
 }
 const rig=base.bones.map(b=>{
  const src=b.parent?originalWorld.get(b.parent):[0,0,0],parent=b.parent?fittedWorld.get(b.parent):[0,0,0];
  const p=b.position.map((v,i)=>v+src[i]),q=projectR16PlayerLandmark(variant,...p);
  originalWorld.set(b.name,p);fittedWorld.set(b.name,q);
  const pos=q.map((v,i)=>v-parent[i]);return {...b,position:pos};
 });
 const yOf=(y)=>transforms(variant,y).Y;
 const fit={...ANATOMY,height:yOf(ANATOMY.height),headY:yOf(ANATOMY.headY),hipY:yOf(ANATOMY.hipY),
  pelvisY:yOf(ANATOMY.pelvisY),ankleY:yOf(ANATOMY.ankleY),upperLeg:yOf(ANATOMY.hipY)-yOf(ANATOMY.kneeY),
  lowerLeg:yOf(ANATOMY.kneeY)-yOf(ANATOMY.ankleY)};
 // This surface retains the same closed topology, color channels and skinning;
 // only its rest geometry and rig change when a seed is explicit.
 return {...base,positions,normals,bones:rig,fit,variant};
}
