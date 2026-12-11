// Conservative oriented roof-volume sweep for the existing East Yard lane.
// Check the camera boom with a lens margin, not only the centre ray.
const margin=.17;
const transform=(p,lot)=>{const c=Math.cos(lot.yaw),s=Math.sin(lot.yaw),x=p.x-lot.x,z=p.z-lot.z;return {x:c*x-s*z,y:p.y-lot.base,z:s*x+c*z};};
export function enterRoof(a,b,lot){
 const e=transform(a,lot),v=transform(b,lot),d={x:v.x-e.x,y:v.y-e.y,z:v.z-e.z};
 const ex=lot.w*.5+.31,ez=lot.d*.5+.39,m=lot.rise/ex,ridge=lot.wall+lot.rise+.24;
 const faces=[
  [1,0,0,ex+margin],[-1,0,0,ex+margin],
  [0,0,1,ez+margin],[0,0,-1,ez+margin],
  [0,-1,0,.75+margin],
  [m,1,0,ridge+margin*Math.hypot(m,1)],[-m,1,0,ridge+margin*Math.hypot(m,1)]
 ];
 let low=0,high=1;
 for(const [x,y,z,k] of faces){
  const origin=x*e.x+y*e.y+z*e.z,delta=x*d.x+y*d.y+z*d.z,remaining=k-origin;
  if(Math.abs(delta)<1e-9){if(remaining<0)return null;continue;}
  const t=remaining/delta;
  if(delta>0)high=Math.min(high,t);else low=Math.max(low,t);
  if(high<low)return null;
 }
 return {t:low,leave:high,lot:lot.id};
}
export function clearMarketBoom(target,camera,lots){
 const L=Math.hypot(camera.x-target.x,camera.y-target.y,camera.z-target.z);
 if(L<.3)return {position:camera,blocker:null,boom:L};
 let first=null;
 for(const lot of lots){
  const hit=enterRoof(target,camera,lot);
  // If the target is already inside a conservative roof volume, do not
  // shorten into the player or alter unrelated indoor behavior.
  if(hit&&hit.t>.03&&(!first||hit.t<first.t))first=hit;
 }
 if(!first)return {position:camera,blocker:null,boom:L};
 const fraction=Math.max(.04,first.t-.10/L);
 const position=Object.fromEntries(['x','y','z'].map(k=>[k,target[k]+(camera[k]-target[k])*fraction]));
 return {position,blocker:first.lot,boom:L*fraction,entry:first.t,unclipped:L};
}
