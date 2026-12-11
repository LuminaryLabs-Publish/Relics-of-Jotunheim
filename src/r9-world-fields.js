import {createLongGeography,longStage} from './r14-long-geography.js';
import {terrainPasses,createTerrainKit,profileAt} from './r9-terrain-kit.js';
import {riverPasses,createRiverKit} from './r9-river-kit.js';
import {pathPasses,createPathKit} from './r9-path-kit.js';
export const WORLD_PATCH_SIZE=48;
export const r9WorldPasses=terrainPasses.map((t,i)=>({pass:i+1,terrain:t.description,river:riverPasses[i].description,path:pathPasses[i].description}));
export function createWorldFields({seed=90121,pass=10,longPass=0}={}){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(pass)||pass<1||pass>10)throw RangeError('invalid R9 world seed/pass');
 const crossings=new Map(),depthStage=longStage(longPass),geography=createLongGeography(seed,depthStage);
 const terrain=createTerrainKit(seed,profileAt(terrainPasses,pass));
 const river=createRiverKit(seed,profileAt(riverPasses,pass)),road=createPathKit(seed,profileAt(pathPasses,pass),depthStage>=2?geography:null);
 const raw=(x,z)=>terrain.raw(x,z)+(depthStage?geography.elevation(x,z):0);
 function sample(x,z){
  const baseHeight=raw(x,z),flow=river.section(x,z),land=terrain.derive(x,z,baseHeight,flow);
  const district=depthStage?geography.district(z):null;
  const trail=road.section(x,z,raw),walk=road.condition(land,trail,flow,district?.fade??0);
  const riverWet=flow.distance<=flow.edgeWidth&&land.groundHeight<flow.waterHeight;
  return {height:walk.height,y:walk.height,groundHeight:land.groundHeight,baseHeight,
   pathDistance:trail.distance,pathWidth:trail.width,path:walk.path,roadMask:walk.roadMask,
   route:trail.route,bridge:walk.bridge,riverDistance:flow.distance,riverWidth:flow.width,waterHeight:flow.waterHeight,waterY:flow.waterHeight,wet:riverWet,
   erosion:land.erosion,biome:land.biome,riverBand:flow.band,...(district?{district:district.name,districtId:district.id,districtTintA:district.tintA,districtTintB:district.tintB,districtTintPhase:district.tintPhase,districtTintBlend:district.tintBlend,treeDensity:district.treeDensity}:null)};
 }
 // Resolve the deck and dry approaches once per route and drainage band.
 // All players, markers, and streamed render patches use the same identity.
 function crossing(route,band){
  const key=route+':'+band;
  if(crossings.has(key))return crossings.get(key);
  if(pass<6||![route,band].every(Number.isSafeInteger)||route<0||route>1)return null;
  const base=band*river.period-42;
  let lo=base-25,hi=base+25;
  for(let i=0;i<24;i++){
   const z=(lo+hi)/2;
   if(z>river.center(road.center(z,route),band))hi=z;
   else lo=z;
  }
  const z=(lo+hi)/2,x=road.center(z,route),mid=sample(x,z);
  const bank=dir=>{
   for(let d=.5;d<20;d+=.25){
    const q=z+dir*d,p=road.center(q,route),v=sample(p,q);
    if(!v.wet&&!v.bridge&&v.pathDistance<v.pathWidth)return Object.freeze({x:p,z:q,height:v.height});
   }
   return null;
  };
  const south=bank(1),north=bank(-1);
  const result=mid.bridge&&mid.wet&&north&&south?Object.freeze({key,route,band,south,north,mid:Object.freeze({x,z,height:mid.height,waterHeight:mid.waterHeight})}):null;
  // Directed travel is unbounded; keep a modest deterministic cache.
  if(crossings.size>=64)crossings.delete(crossings.keys().next().value);
  crossings.set(key,result);
  return result;
 }
 function patch(cx,cz,{resolution=48,segments=resolution,size=WORLD_PATCH_SIZE}={}){
  resolution=segments;
  if(![cx,cz,resolution].every(Number.isSafeInteger)||resolution<2||resolution>160||!Number.isFinite(size)||size<=0)throw RangeError('invalid patch lattice');
  const originX=cx*size,originZ=cz*size,vertexCount=(resolution+1)**2;
  const height=new Float32Array(vertexCount),groundHeight=new Float32Array(vertexCount),
   waterHeight=new Float32Array(vertexCount),roadMask=new Float32Array(vertexCount),biome=new Float32Array(vertexCount),
   wet=new Uint8Array(vertexCount),bridge=new Uint8Array(vertexCount);
  const step=size/resolution;
  for(let j=0;j<=resolution;j++)for(let i=0;i<=resolution;i++){
   const f=sample((cx*resolution+i)*step,(cz*resolution+j)*step),k=j*(resolution+1)+i;
   height[k]=f.height;groundHeight[k]=f.groundHeight;waterHeight[k]=f.waterHeight;
   roadMask[k]=f.roadMask;biome[k]=f.biome;wet[k]=+f.wet;bridge[k]=+f.bridge;
  }
  return {cx,cz,size,resolution,originX,originZ,height,groundHeight,waterHeight,roadMask,biome,wet,bridge};
 }
 return {seed,pass,longPass:depthStage,district:geography.district,sample,at:sample,height:(x,z)=>sample(x,z).height,pathCenter:road.center,pathSection:(x,z)=>road.section(x,z,raw),riverCenter:river.center,riverSection:river.section,riverPeriod:river.period,branch:road.branch,crossing,patch};
}
export const createR9World=createWorldFields;
