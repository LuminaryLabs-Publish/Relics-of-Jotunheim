import {octaveNoise} from './kit-noise.js';
// All functions use absolute coordinates. Reconstructing or unloading a tile
// cannot advance a random cursor, pick a different district, or move a route.
const firstDepth=456,rampDepth=156,chunk=510;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{const t=clamp(x);return t*t*t*(t*(6*t-15)+10);};
const mix=(a,b,t)=>a+(b-a)*t;
export const longStages=Object.freeze([
 '01 / Blend continuous district geography beyond the original proof horizon',
 '02 / Seed irregular fork widths, turning points and rejoin spacing',
 '03 / Resolve stable dry waystations and longitudinal route guidance',
 '04 / Stream actual waypoint structures and visible district colors',
 '05 / Run bounded extraction-ring and native continuous contact checks',
]);
export const longStage=v=>Math.max(0,Math.min(5,Math.trunc(Number(v)||0)));
export const longFade=z=>ease((-z-firstDepth)/rampDepth);
const hash=(seed,n,salt=0)=>{
 let x=(seed^Math.imul(n+0x723,0x9e3779b1)^Math.imul(salt,0x165667b1))|0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;
};
const recipes=[
 {name:'Snowcut woods',uplift:1.5,ridge:6,trees:.88,tint:'#819aa2'},
 {name:'Basalt rim',uplift:3.1,ridge:13,trees:.49,tint:'#70818d'},
 {name:'Pale heath',uplift:.5,ridge:3,trees:1.2,tint:'#989f91'},
 {name:'Glacial shelf',uplift:2.0,ridge:11,trees:.32,tint:'#9cb5c4'},
 {name:'Willow basin',uplift:.8,ridge:3,trees:1.26,tint:'#8b9b84'},
 {name:'Ironpine ridge',uplift:1.9,ridge:9,trees:1.1,tint:'#839689'},
];
export function createLongGeography(seed,stage){
 const active=longStage(stage);
 const shift=Math.floor(hash(seed,0,10)*recipes.length);
 const firstType=i=>((shift+i)%recipes.length+recipes.length)%recipes.length;
 // Three or more distinct profiles are guaranteed over the first kilometers.
 function cell(i){return recipes[firstType(i)];}
 function district(z){
  const fade=active?longFade(z):0;
  if(!fade)return null;
  const phase=(-z-firstDepth)/chunk,i=Math.floor(phase),t=phase-i;
  const a=cell(i),b=cell(i+1),contrast=ease((t-.66)/.34);
  return {id:'district:'+i,name:contrast>.52?b.name:a.name,ordinal:i,phase:t,fade,
   uplift:mix(a.uplift,b.uplift,contrast),ridge:mix(a.ridge,b.ridge,contrast),
   treeDensity:mix(1,mix(a.trees,b.trees,contrast),fade),tint:contrast>.52?b.tint:a.tint,tintA:a.tint,tintB:b.tint,tintPhase:contrast,tintBlend:fade*(.11+.13*Math.sin(t*Math.PI)**2)};
 }
 function elevation(x,z){
  const d=district(z);if(!d)return 0;
  const phase=x*.006+octaveNoise(seed^741,x*.002,z*.002,2)*.34;
  const spine=.5+.5*Math.sin(phase+z*.0032);
  const outer=ease((Math.abs(x)-14)/45);
  const ridge=Math.pow(spine,2.6)*d.ridge*outer;
  const hummock=1.2*octaveNoise(seed^215,x*.007,z*.006,3);
  return d.fade*(d.uplift+ridge+hummock);
 }
 function drift(z){
  const f=active>=2?longFade(z):0;
  return f*19*octaveNoise(seed^0x78be,0,z*.0039,3);
 }
 // Seeded junction jitter alters each interval's length without ambiguity about
 // which adjacent junction owns a point. Sin² gives zero slope at both toes.
 function junction(i){return firstDepth+i*226+(hash(seed,i,91)-.5)*75;}
 function loop(z){
  const d=-z;
  let i=Math.floor((d-firstDepth)/226);
  while(d<junction(i))i--;
  while(d>=junction(i+1))i++;
  const t=(d-junction(i))/(junction(i+1)-junction(i)),w=9+18*hash(seed,i,43);
  return Math.sin(t*Math.PI)**2*w*(hash(seed,i,55)<.23?-1:1);
 }
 return {stage:active,district,elevation,drift,loop};
}

export function createLongStations({seed,field,at,stage=5}){
 const active=longStage(stage),saved=new Map();
 const markerDepth=i=>530+i*810+Math.floor(hash(seed,i,236)*36);
 function station(i){
  if(active<3||!Number.isSafeInteger(i)||i<0)return null;
  if(saved.has(i))return saved.get(i);
  const n=markerDepth(i);
  let value=null;
  for(const offset of [0,3,-3,6,-6,10,-10,14,-14,19,-19,23,-23]){
   const z=-n+offset,x=field.pathCenter(z),q=at(x,z);
   if(!Number.isFinite(q.height)||q.wet||q.bridge||q.pathDistance>q.pathWidth)continue;
   const d=field.district(z);if(!d)continue;
   for(const side of hash(seed,i,88)>.5?[-1,1]:[1,-1]){
    const postX=x+side*(q.pathWidth+1.24),surface=at(postX,z);
    if(surface.wet||surface.bridge||Math.abs(surface.height-q.height)>.72)continue;
    value=Object.freeze({id:'waystone:'+seed+':'+i,index:i,label:d.name+' waystone',
     x,z,y:q.height,km:Math.round(-z/10)/100,postX,postY:surface.height,side,district:d.name,tint:d.tint});
    break;
   }
   if(value)break;
  }
  if(saved.size>=32)saved.delete(saved.keys().next().value);
  saved.set(i,value);return value;
 }
 function near(z,range=108){
  if(active<3||!Number.isFinite(z)||!Number.isFinite(range)||range<0)return [];
  const i=Math.max(0,Math.floor((-z-530)/810)),span=Math.min(6,Math.ceil(range/810)+1),out=[];
  for(let j=Math.max(0,i-span);j<=i+span;j++){const q=station(j);if(q&&Math.abs(z-q.z)<=range)out.push(q);}
  return out;
 }
 function state(x,z,{home=false}={}){
  if(active<3||![x,z].every(Number.isFinite))return null;
  const branch=field.branch(z),route=branch.distinct&&Math.abs(x-branch.alternate)<Math.abs(x-branch.primary)?1:0;
  const i=Math.max(0,Math.floor((-z-530)/810)),all=[];
  for(let n=Math.max(0,i-2);n<i+4;n++){const row=station(n);if(row)all.push(row);}
  const atStop=all.find(q=>Math.abs(q.z-z)<=6&&Math.abs(q.x-x)<=6);
  let target=atStop??(home?all.filter(q=>q.z>z).at(-1):all.find(q=>q.z<z));
  if(home&&!target)target={id:'camp',label:'Camp',x:0,z:0,km:0};
  const district=field.district(z);
  return {district:district?.name??'Timberline',route,traveled:Math.round(Math.max(0,-z)),distance:target?Math.round(Math.hypot(x-target.x,z-target.z)):null,
   status:atStop?'at waystone':home?'campward':'outbound',active:target?{id:target.id,label:target.label,x:target.x,z:target.z,km:target.km}:null};
 }
 return {station,near,state,cacheSize:()=>saved.size};
}
