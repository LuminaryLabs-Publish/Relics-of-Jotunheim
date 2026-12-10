import {terrainPasses,createTerrainKit,profileAt} from './r9-terrain-kit.js';
import {riverPasses,createRiverKit} from './r9-river-kit.js';
import {pathPasses,createPathKit} from './r9-path-kit.js';
export const WORLD_PATCH_SIZE=48;
export const r9WorldPasses=terrainPasses.map((t,i)=>({pass:i+1,terrain:t.description,river:riverPasses[i].description,path:pathPasses[i].description}));
export function createWorldFields({seed=90121,pass=10}={}){
 if(!Number.isSafeInteger(seed)||!Number.isInteger(pass)||pass<1||pass>10)throw RangeError('invalid R9 world seed/pass');
 const terrain=createTerrainKit(seed,profileAt(terrainPasses,pass));
 const river=createRiverKit(seed,profileAt(riverPasses,pass)),road=createPathKit(seed,profileAt(pathPasses,pass));
 function sample(x,z){
  const baseHeight=terrain.raw(x,z),flow=river.section(x,z),land=terrain.derive(x,z,baseHeight,flow);
  const trail=road.section(x,z,terrain.raw),walk=road.condition(land,trail,flow);
  const riverWet=flow.ratio<=1.07&&land.groundHeight<flow.waterHeight;
  return {height:walk.height,y:walk.height,groundHeight:land.groundHeight,baseHeight,
   pathDistance:trail.distance,pathWidth:trail.width,path:walk.path,roadMask:walk.roadMask,
   route:trail.route,bridge:walk.bridge,riverDistance:flow.distance,riverWidth:flow.width,waterHeight:flow.waterHeight,waterY:flow.waterHeight,wet:riverWet,
   erosion:land.erosion,biome:land.biome,riverBand:flow.band};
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
 return {seed,pass,sample,at:sample,height:(x,z)=>sample(x,z).height,pathCenter:road.center,pathSection:(x,z)=>road.section(x,z,terrain.raw),riverCenter:river.center,riverSection:river.section,riverPeriod:river.period,patch};
}
export const createR9World=createWorldFields;
