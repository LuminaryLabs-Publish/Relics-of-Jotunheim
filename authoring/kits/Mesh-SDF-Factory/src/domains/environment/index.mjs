import {sampleSDF,sampleAtlas,brickVoxel} from '../../mesh-sdf.mjs';
const ok=x=>typeof x==='number'&&Number.isFinite(x);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Instances hold references, never a copy of an object's baked distance buffer.
export function placeField(field,{translation=[0,0,0],rotation=[0,0,0,1],scale=1}={}){
 if(!translation.every(ok)||translation.length!==3||rotation.length!==4||!rotation.every(ok)||!ok(scale)||scale<=0)throw Error('Expected finite transform, unit quaternion, and positive uniform scale');
 const length=Math.hypot(...rotation);if(Math.abs(length-1)>1e-5)throw Error('Normalize quaternion first');
 const q=rotation.slice(0,3).map(x=>-x),qW=rotation[3];
 const get=field.format==='rg8-atlas'?(...x)=>sampleAtlas(field,...x):field.format==='r16-bricks-le'?(...p)=>sampleSDF(field,...p,(x,y,z)=>brickVoxel(field,x,y,z)):(...p)=>sampleSDF(field,...p);
 return {field,translation:[...translation],rotation:[...rotation],scale,sample(x,y,z){
  const v=[(x-translation[0])/scale,(y-translation[1])/scale,(z-translation[2])/scale];
  const uv=cross(q,v),uuv=cross(q,uv);const p=v.map((a,i)=>a+2*(qW*uv[i]+uuv[i]));
  return scale*get(...p);
 }};
}
export function composeFields(operation,instances){
 if(!instances.length||!instances.every(x=>typeof x.sample==='function'))throw Error('Expected at least one field instance');
 if(operation==='subtract'&&instances.length!==2)throw Error('Subtract requires a base and a cut');
 if(!['union','intersect','subtract'].includes(operation))throw Error('Unknown field composition');
 if(!instances.every(x=>x.field.signed))throw Error('Sign-based composition needs signed fields');
 return {operation,sample(x,y,z){
  const d=instances.map(q=>q.sample(x,y,z));
  return operation==='union'?Math.min(...d):operation==='intersect'?Math.max(...d):Math.max(d[0],-d[1]);
 }};
}
