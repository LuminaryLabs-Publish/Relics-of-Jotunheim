import {fitDeparture} from './departure-fit-r43.mjs';
export const highlandMarker=Object.freeze({id:'highland-north',route:0,side:1,shoulder:.9,file:'r43-north-departure.glb'});
const R=Math.hypot(.495,.12);
function routeDistance(x,z,route) {
 let d=Infinity;
 for(let i=1;i<route.points.length;i++){
  const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[2]-a[2];
  const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));
  d=Math.min(d,Math.hypot(x-a[0]-dx*u,z-a[2]-dz*u));
 }
 return d;
}
export function fitHighlandFork(region,sample) {
 if(region?.id!=='giant-highlands')return null;
 const {routes,props=[]}=region, road=routes.find(x=>x.id==='trail-0'),wrong=routes.find(x=>x.id==='trail-1');
 if(road!==routes[0]||!road||!wrong)return null;
 for(let index=5;index<=16;index++){
  const c=road.points[index];if(!c)continue;
  // Look for the first real gap, where the sign cannot be read as marking both tracks.
  const split=routeDistance(c[0],c[2],wrong)-road.width-wrong.width;
  if(split<.4)continue;
  const p=fitDeparture({...highlandMarker,index},routes,(x,z)=>sample(x,z)?.height);
  if(!p)continue;
  const clearance=Math.min(...routes.map(r=>routeDistance(p.x,p.z,r)-r.width-R));
  if(clearance<.25)continue;
  const propClearance=Math.min(Infinity,...props.filter(q=>Number.isFinite(q.x)&&Number.isFinite(q.z)).map(q=>Math.hypot(q.x-p.x,q.z-p.z)-(q.radius??0)-R));
  if(propClearance<.6)continue;
  const [cos,sin]=[Math.cos(p.angle),Math.sin(p.angle)];
  const support=[[-.125,-.12],[-.125,.12],[0,0],[.125,-.12],[.125,.12]].map(([x,z])=>sample(p.x+x*cos+z*sin,p.z-x*sin+z*cos));
  if(support.some(q=>!Number.isFinite(q?.height)||q.wet||q.bridge))continue;
  const low=Math.min(...support.map(x=>x.height)),high=Math.max(...support.map(x=>x.height));
  if(high-low>.054)continue;
  return {...p,clearance,propClearance,split,supportVariation:high-low,baseY:p.y-.018};
 }
 return null;
}
