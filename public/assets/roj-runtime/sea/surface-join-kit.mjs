const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const minmod=(a,b)=>a*b>0?Math.sign(a)*Math.min(Math.abs(a),Math.abs(b)):0;
function hermite(x0,x1,y0,y1,m0,m1,x){
 const d=x1-x0;if(Math.abs(d)<1e-8)return y0;
 const t=clamp((x-x0)/d,0,1),u=t*t,v=u*t;
 return (2*v-3*u+1)*y0+(v-2*u+t)*d*m0+(-2*v+3*u)*y1+(v-u)*d*m1;
}
export const joinBand=Object.freeze({headRingLimit:4,bodyRingLimit:0,maxXYShift:3.0});
export function makeSurfaceJoin(T,head,body){
 const count=48,H=49,B=48, hp=head.geometry.attributes.position,bp=body.geometry.attributes.position;
 const hn=head.geometry.attributes.normal,bn=body.geometry.attributes.normal;
 const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3(),s=new T.Vector3(),normal=new T.Vector3(),source=new T.Vector3();
 let undo=[],last=null,calls=0;
 function restore(){
  for(const [att,n,x,y,z] of undo)att.setXYZ(n,x,y,z);
  undo=[];last=null;
 }
 function put(att,n,x,y,z){undo.push([att,n,att.getX(n),att.getY(n),att.getZ(n)]);att.setXYZ(n,x,y,z);}
 function avgNormal(first,second,j){
  p.fromBufferAttribute(first,j);q.fromBufferAttribute(second,j);
  if(p.dot(q)<0)q.negate();normal.addVectors(p,q).normalize();
  return normal;
 }
 function fixNormals(pos,n,stride,limit,reverse){
  for(let row=1;row<=limit;row++)for(let j=0;j<count;j++){
   const at=row*stride+j;
   p.fromBufferAttribute(pos,(row+1)*stride+j).sub(q.fromBufferAttribute(pos,(row-1)*stride+j));
   r.fromBufferAttribute(pos,row*stride+(j+1)%count).sub(s.fromBufferAttribute(pos,row*stride+(j+count-1)%count));
   normal.crossVectors(p,r).normalize();source.fromBufferAttribute(n,at);if(normal.dot(source)<0)normal.negate();
   put(n,at,normal.x,normal.y,normal.z);
   if(!reverse&&j===0)put(n,row*stride+count,normal.x,normal.y,normal.z);
  }
 }
 function angleDeg(){
  let min=1;
  for(let j=0;j<count;j++){p.fromBufferAttribute(hn,j);q.fromBufferAttribute(bn,j);min=Math.min(min,p.dot(q));}
  return Math.acos(clamp(min,-1,1))*180/Math.PI;
 }
 function apply(){
  if(last)return last;
  let gap=0,maxShift=0,outsideEdited=0;
  for(let j=0;j<count;j++){
   p.fromBufferAttribute(hp,j);q.fromBufferAttribute(bp,j);gap=Math.max(gap,p.distanceTo(q));
  }
  const preNormals=angleDeg();
  for(let j=0;j<count;j++){
   const hz=hp.getZ(4*H+j),sz=hp.getZ(j),bz=bp.getZ(B+j);
   for(const [a,n,anchor,boundary,stride] of [[hp,4,hz,sz,H],[bp,1,bz,sz,B]]){
    for(let k=1;k<n;k++){
     const i=k*stride+j, z=a.getZ(i), row=[a.getX(i),a.getY(i)], newXY=[];
     for(let axis=0;axis<2;axis++){
      const get=(p,i)=>axis===0?p.getX(i):p.getY(i);
      const vh=get(hp,4*H+j), vb=get(bp,B+j), root=get(hp,j), current=row[axis];
      const m=minmod((vh-root)/(hz-sz),(root-vb)/(sz-bz));
      const edge=get(a,n*stride+j), next=get(a,(n+1)*stride+j), ez=a.getZ((n+1)*stride+j);
      const slope=(next-edge)/(ez-anchor||1);
      const val=hermite(boundary,anchor,root,edge,m,slope,z);newXY.push(val-current);
     }
     const distance=Math.hypot(...newXY),ratio=Math.min(1,joinBand.maxXYShift/Math.max(distance,1e-12));maxShift=Math.max(maxShift,distance*ratio);
     const x=row[0]+newXY[0]*ratio,y=row[1]+newXY[1]*ratio;
     put(a,i,x,y,z);
     if(stride===49&&j===0)put(a,k*stride+48,x,y,z);
    }
   }
  }
  fixNormals(hp,hn,H,4,false);fixNormals(bp,bn,B,3,true);
  for(let j=0;j<count;j++){
   const u=avgNormal(hn,bn,j), {x,y,z}=u;
   put(hn,j,x,y,z);put(bn,j,x,y,z);
   if(j===0)put(hn,48,x,y,z);
  }
  hp.needsUpdate=bp.needsUpdate=hn.needsUpdate=bn.needsUpdate=true;
  return last={gap,preNormalAngle:preNormals,postNormalAngle:angleDeg(),maxShift,outsideEdited,calls:++calls};
 }
 return {restore,apply,inspect:()=>last};
}
