import {createHash} from 'node:crypto';
import {surface,trailDistance} from './expedition-kits.mjs';
const q=x=>+x.toFixed(4);
function rng(s){return ()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
export const species=['tundra-fescue','ice-sedge','bronze-rush'];
export function growGrass(region,seed,budget=1380){
 const plants=[],r=rng(seed),routes=region.routes,t=region.terrain,byPoint=new Map();
 const types=species.map((type)=>({type,count:0}));
 const check=(x,z,radius)=>Math.hypot(x,z)>2.55&&Math.hypot(x,z)<82&&
   trailDistance(x,z,routes)>radius+.64&&
   region.props.every(p=>Math.hypot(x-p.x,z-p.z)>p.radius+radius*.55)&&
   region.sites.every(s=>Math.hypot(x-s.x,z-s.z)>radius+2.8);
 for(let attempts=0;plants.length<budget&&attempts<budget*43;attempts++){
  const ri=(r()*routes.length)|0,route=routes[ri],i=3+((r()*(route.points.length-6))|0);
  const pt=route.points[i],a=route.points[i-1],b=route.points[i+1],L=Math.hypot(b[2]-a[2],b[0]-a[0]);
  const nx=(b[2]-a[2])/L,nz=(a[0]-b[0])/L;
  const bias=r()>.5?1:-1;
  const margin=bias*(route.width+1.1+r()**2*10.1);
  const along=(r()-.5)*3.2;
  const x=q(pt[0]+nx*margin-nz*along),z=q(pt[2]+nz*margin+nx*along);
  const dice=r();const ix=dice<.53?0:dice<.81?1:2,scale=q(.55+r()*1.20),rad=.29*scale;
  if(!check(x,z,rad))continue;
  const bin=Math.round(x/.34)+':'+Math.round(z/.34);if(byPoint.has(bin))continue;
  byPoint.set(bin,true);types[ix].count++;
  plants.push({type:species[ix],x,z,y:q(surface(t,x,z)-.014),scale,yaw:q(r()*Math.PI*2),tint:q(.78+r()*.38)});
 }
 if(plants.length!==budget||types.some(v=>v.count<budget*.08))throw Error('Unbalanced or impossible grass configuration: '+region.id);
 if(plants.some(p=>!check(p.x,p.z,.29*p.scale)||Math.abs(p.y+.014-surface(t,p.x,p.z))>.0002))throw Error('Vegetation intersection');
 return {plants,types};
}
export function addSurfaceLayer(source,budget){
 const reports=[];
 const regions=source.regions.map((region,i)=>{
  const seed=source.seed+6113+i*197,{plants,types}=growGrass(region,seed,budget);
  const fingerprint=createHash('sha256').update(JSON.stringify(plants)).digest('hex');
  const repeat=createHash('sha256').update(JSON.stringify(growGrass(region,seed,budget).plants)).digest('hex');
  if(fingerprint!==repeat)throw Error('Grass seed was not repeatable');
  reports.push({region:region.id,plants:plants.length,types,fingerprint,rootToleranceMeters:.0002,clearanceBeyondTrailMeters:.64});
  return {...region,grass:plants};
 });
 return {output:{...source,surfaceEdition:'grass-stone-pbr-r4',regions},reports};
}
