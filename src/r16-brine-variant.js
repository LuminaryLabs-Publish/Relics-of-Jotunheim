// Seeded, invertible local anatomy transform for the authored continuous hide.
// Same transform applied to skin, claws, eyes and bind pivots. UVs and weights stay attached.
import {Vector3} from 'three';
export function parseModelSeed(value){
 if(value==null||value==='')return undefined;
 const n=Number(value);return Number.isInteger(n)&&n>=0&&n<=0xffffffff?n:undefined;
}
function channels(seed){
 let s=seed>>>0;
 return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),s|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
export function brineRecipe(seed){
 const n=parseModelSeed(seed);
 if(!n)return null;
 const rnd=channels(n),r=m=>(rnd()*2-1)*m;
 return Object.freeze({seed:n,bodyWidth:r(.17),bellyHeight:r(.09),stanceWidth:r(.125),
  snoutLength:r(.18),tailLength:r(.16),tailCurve:r(.20),crestHeight:r(.17),
  undertone:r(.036),pigment:r(.16),roughness:r(.13)});
}
const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const ds=t=>t<=0||t>=1?0:6*t*(1-t);
const unit=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
export function brineMap(r,x,y,z){
 if(!r)return [x,y,z,1,0,0,1,0,1];
 const a0=(y-.19)/.48, b0=(Math.abs(z)-.31)/.42,c0=(.30-y)/.29;
 const tail=Math.max(0,z-.55),muzzle=Math.min(0,z+.60);
 const mid=1-sm(b0),dmid=-ds(b0)*Math.sign(z)/.42;
 const a=1+r.bodyWidth*sm(a0)*mid+r.stanceWidth*sm(c0);
 const b=x*(r.bodyWidth*ds(a0)/.48*mid-r.stanceWidth*ds(c0)/.29);
 const tailBend=r.tailCurve*tail*tail;
 const c=x*r.bodyWidth*sm(a0)*dmid+2*r.tailCurve*tail;
 const tip=Math.max(0,y-.59),crest=tip*tip/.36;
 const midY=1+r.bellyHeight*mid;
 const d=midY+2*tip*r.crestHeight*mid/.36;
 const e=(y*r.bellyHeight+crest*r.crestHeight)*dmid;
 const f=1+2*r.tailLength*tail/1.25-2*r.snoutLength*muzzle/.66;
 return [x*a+tailBend,y*midY+crest*r.crestHeight*mid,z+r.tailLength*tail*tail/1.25-r.snoutLength*muzzle*muzzle/.66,a,b,c,d,e,f];
}
export function applyBrineVertex(r,position,normal,tangent){
 const [X,Y,Z,a,b,c,d,e,f]=brineMap(r,...position);
 const [i,j,k]=normal;
 const nx=i/a,ny=(j-b*nx)/d,nz=(k-c*nx-e*ny)/f;
 const n=unit(nx,ny,nz);
 let t;
 if(tangent){
  const [u,v,w,hand]=tangent;const tx=a*u+b*v+c*w,ty=d*v+e*w,tz=f*w;
  const dot=n[0]*tx+n[1]*ty+n[2]*tz;
  t=[...unit(tx-dot*n[0],ty-dot*n[1],tz-dot*n[2]),hand];
 }
 return {p:[X,Y,Z],n,t,jacobian:a*d*f};
}
export function applyBrineVariant(scene,recipe){
 if(!recipe)return [];
 scene.updateMatrixWorld(true);
 const final=new Map(),resources=[],skeletons=new Set(),recolor=new Map();
 scene.traverse(o=>{
  if(o.isBone){
   const p=o.getWorldPosition(new Vector3());final.set(o,new Vector3(...brineMap(recipe,p.x,p.y,p.z).slice(0,3)));
  }
 });
 // Ancestors first; preserve each existing rotation and coordinate system.
 for(const [bone,p] of final){
  bone.position.copy(bone.parent.worldToLocal(p.clone()));
  bone.updateWorldMatrix(false,true);
 }
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  o.geometry=o.geometry.clone();
  resources.push(o.geometry);
  const P=o.geometry.getAttribute('position'),N=o.geometry.getAttribute('normal'),Ta=o.geometry.getAttribute('tangent');
  for(let i=0;i<P.count;i++){
   const p=[P.getX(i),P.getY(i),P.getZ(i)],n=[N.getX(i),N.getY(i),N.getZ(i)];
   const t=Ta?[Ta.getX(i),Ta.getY(i),Ta.getZ(i),Ta.getW(i)]:null;
   const a=applyBrineVertex(recipe,p,n,t);P.setXYZ(i,...a.p);N.setXYZ(i,...a.n);
   if(Ta)Ta.setXYZW(i,...a.t);
  }
  P.needsUpdate=N.needsUpdate=true;if(Ta)Ta.needsUpdate=true;
  o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();
  skeletons.add(o.skeleton);
  const mat=o.material;
  if(!recolor.has(mat)){
   const m=mat.clone(),p=recipe.pigment,h=recipe.undertone;
   if(mat.map){const cl=v=>Math.min(1,Math.max(0,v));m.color.setRGB(cl(.93+p+h),cl(.93+p*.56-h*.2),cl(.93+p*.39-h*.85));}
   m.roughness=Math.min(1,Math.max(.22,m.roughness+recipe.roughness));recolor.set(mat,m);resources.push(m);
  }
  o.material=recolor.get(mat);
 });
 for(const sk of skeletons){sk.calculateInverses();sk.update();}
 return resources;
}
