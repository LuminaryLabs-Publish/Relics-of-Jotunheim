// Static authored box index for camera clearance, not player collision. A
// conservative bounding box keeps the near frustum outside rock instances
// without changing visibility, placement, shadows, or the scripted aim point.
const CELL=8, CLIP_MARGIN=.22, LENS_REACH=1.1, PAD=.36, FEATHER=1.25;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
const hypotBox=(x,z,b)=>Math.hypot(Math.max(b.min.x-x,0,x-b.max.x),Math.max(b.min.z-z,0,z-b.max.z));

export function createCameraPropClearance(T,meshes=[]){
 const buckets=new Map(), v=new T.Matrix4(), m=new T.Matrix4(), total=new Set();
 const e=new T.Vector3(CLIP_MARGIN,CLIP_MARGIN,CLIP_MARGIN);
 const eachCell=(x0,z0,x1,z1,visit)=>{
  for(let z=Math.floor(z0/CELL);z<=Math.floor(z1/CELL);z++)
   for(let x=Math.floor(x0/CELL);x<=Math.floor(x1/CELL);x++)visit(`${x}:${z}`);
 };
 for(const mesh of meshes){
  if(!mesh.geometry||total.has(mesh))continue;total.add(mesh);
  mesh.updateWorldMatrix(true,false);
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  const local=mesh.geometry.boundingBox;
  if(!local||local.isEmpty())continue;
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(i,m);v.multiplyMatrices(mesh.matrixWorld,m);}
   else v.copy(mesh.matrixWorld);
   const b=local.clone().applyMatrix4(v);
   const clip=b.clone().expandByVector(e),entry={b,clip};
   eachCell(clip.min.x,clip.min.z,clip.max.x,clip.max.z,id=>{
    if(!buckets.has(id))buckets.set(id,[]);buckets.get(id).push(entry);
   });
  }
 }
 const visited=new Set(), lens=new T.Vector3(), direction=new T.Vector3(), hit=new T.Vector3(), r=new T.Ray();
 function forBounds(x0,z0,x1,z1,visit){
  visited.clear();
  eachCell(x0,z0,x1,z1,id=>{
   for(const entry of buckets.get(id)??[]){if(visited.has(entry))continue;visited.add(entry);visit(entry);}
  });
 }
 function near(origin,end){
  direction.subVectors(end,origin);const length=direction.length();
  if(length<1e-6)return Infinity;
  r.set(origin,direction.multiplyScalar(1/length));let closest=Infinity;
  forBounds(Math.min(origin.x,end.x),Math.min(origin.z,end.z),Math.max(origin.x,end.x),Math.max(origin.z,end.z),({clip})=>{
   // Ignore an enclosing prop when the focus has entered it but the camera
   // itself can get outside. Pulling closer in that case clips more geometry.
   if(clip.containsPoint(origin)){if(clip.containsPoint(end))closest=Math.min(closest,length);return;}
   if(r.intersectBox(clip,hit)){const d=hit.distanceTo(origin);if(d<=length)closest=Math.min(closest,d);}
  });
  return closest;
 }
 function clearEye(eye,look){
  direction.subVectors(look,eye);
  const span=Math.min(LENS_REACH,direction.length());
  if(span>0)direction.normalize();else direction.set(0,0,0);
  lens.copy(eye).addScaledVector(direction,span);
  const margin=PAD+FEATHER;
  const y=eye.y;let lift=0;
  forBounds(Math.min(eye.x,lens.x)-margin,Math.min(eye.z,lens.z)-margin,Math.max(eye.x,lens.x)+margin,Math.max(eye.z,lens.z)+margin,({b})=>{
   // Ignore overhead rock when our full lens envelope passes beneath it.
   if(Math.max(eye.y,lens.y)+PAD<b.min.y)return;
   const step=.2;
   for(let i=0;i<=5;i++){
    const t=i*step, x=eye.x+(lens.x-eye.x)*t,z=eye.z+(lens.z-eye.z)*t;
    const localY=y+(lens.y-y)*t;
    const d=hypotBox(x,z,b), q=1-ease((d-PAD)/FEATHER);
    const rise=Math.max(0,b.max.y+PAD-localY);
    lift=Math.max(lift,rise*q);
   }
  });
  eye.y+=lift;return eye;
 }
 return {near,clearEye};
}
