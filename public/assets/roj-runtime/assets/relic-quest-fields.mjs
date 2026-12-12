/** Seeded wave scores for repeated detail; local implicit fields for singular forms. */
import {seeded} from './relic-quest-state.mjs';
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const TAU=Math.PI*2;
function mixSeed(seed,tag){
 let h=(seed>>>0)^2166136261;
 for(const c of String(tag))h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}
/** Returns bounded signed irregularity. Phase advance scrolls the whole pattern coherently. */
export function octaveSine(seed,tag,{octaves=5,persistence=.53,lacunarity=1.91}={}){
 const r=seeded(mixSeed(seed,tag));const bands=[];
 let frequency=.63, amplitude=1,total=0;
 for(let i=0;i<octaves;i++){
  bands.push([frequency*(.91+.18*r()),amplitude,r()*TAU]);
  total+=amplitude;amplitude*=persistence;frequency*=lacunarity;
 }
 const wave=(x,scroll=0)=>bands.reduce((sum,[f,a,p])=>sum+a*Math.sin((x+scroll)*f+p),0)/total;
 wave.bands=Object.freeze(bands.map(Object.freeze));
 return wave;
}
/** Variable-width courses that always fill the same interval and never cross. */
export function spanCourses(count,extent,wave,amount=.16,scroll=0){
 const scores=Array.from({length:count},(_,i)=>1+clamp(amount,0,.65)*wave(i,scroll));
 const scale=extent/scores.reduce((a,b)=>a+b,0);
 let start=0;
 return scores.map(s=>{const length=s*scale;const out={start,length,center:start+length*.5};start+=length;return out;});
}
export function gyroid(x,y,z){return Math.sin(x)*Math.cos(y)+Math.sin(y)*Math.cos(z)+Math.sin(z)*Math.cos(x);}
export function gyroidField(seed,tag,{pitch=5,thickness=.32,radii=[.76,.96,.72]}={}){
 const r=seeded(mixSeed(seed,tag)),phase=[r()*TAU,r()*TAU,r()*TAU],angle=r()*TAU;
 const c=Math.cos(angle),s=Math.sin(angle);
 const sample=(x,y,z)=>gyroid(pitch*(c*x+s*z)+phase[0],pitch*y+phase[1],pitch*(c*z-s*x)+phase[2]);
 // Intersection caps the sheet at the ellipsoid without letting it touch sockets.
 const field=(x,y,z)=>Math.max(Math.abs(sample(x,y,z))-thickness,Math.hypot(x/radii[0],y/radii[1],z/radii[2])-1);
 return {sample,field};
}
const tetrahedra=[[0,1,3,7],[0,1,5,7],[0,2,3,7],[0,2,6,7],[0,4,5,7],[0,4,6,7]];
const edges=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]];
/** Convert a bounded implicit field to one indexed surface. No renderer or DOM required. */
export function fieldMesh(field,resolution=18){
 const dim=resolution+1, data=new Float32Array(dim**3), nrm=[],pos=[],idx=[],cache=new Map();
 const at=(x,y,z)=>x+y*dim+z*dim*dim;
 const coord=id=>[(id%dim)*2/resolution-1,(Math.floor(id/dim)%dim)*2/resolution-1,Math.floor(id/(dim*dim))*2/resolution-1];
 const normalize=([x,y,z])=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
 const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const normal=(x,y,z)=>{const e=.0004;return normalize([field(x+e,y,z)-field(x-e,y,z),field(x,y+e,z)-field(x,y-e,z),field(x,y,z+e)-field(x,y,z-e)]);};
 for(let i=0;i<data.length;i++)data[i]=field(...coord(i));
 function edgeVertex(a,b){
  const l=Math.min(a,b),h=Math.max(a,b),key=l*data.length+h;
  if(cache.has(key))return cache.get(key);
  const A=coord(l),B=coord(h),t=clamp(data[l]/(data[l]-data[h]),.000001,.999999);
  const p=A.map((x,i)=>x+t*(B[i]-x)),i=pos.length/3;
  pos.push(...p);nrm.push(...normal(...p));cache.set(key,i);return i;
 }
 for(let z=0;z<resolution;z++)for(let y=0;y<resolution;y++)for(let x=0;x<resolution;x++){
  const cube=Array.from({length:8},(_,i)=>at(x+(i&1),y+((i>>1)&1),z+((i>>2)&1)));
  const mask=cube.reduce((v,i,j)=>data[i]<0?v|(1<<j):v,0);if(!mask||mask===255)continue;
  for(const tet of tetrahedra){
   const corners=tet.map(a=>cube[a]),poly=[];
   for(const [i,j] of edges){const a=corners[i],b=corners[j];if((data[a]<0)!==(data[b]<0))poly.push(edgeVertex(a,b));}
   if(poly.length<3)continue;
   const points=poly.map(i=>pos.slice(i*3,i*3+3)),norm=normal(...[0,1,2].map(a=>points.reduce((v,p)=>v+p[a],0)/points.length));
   const c=[0,1,2].map(a=>points.reduce((v,p)=>v+p[a],0)/points.length);
   const u=normalize(points[0].map((x,a)=>x-c[a])),v=normalize(cross(norm,u));
   const order=points.map((p,i)=>{const q=p.map((x,a)=>x-c[a]);return [poly[i],Math.atan2(dot(q,v),dot(q,u))];}).sort((a,b)=>a[1]-b[1]);
   for(let i=1;i+1<order.length;i++)idx.push(order[0][0],order[i][0],order[i+1][0]);
  }
 }
 return {positions:pos,normals:nrm,indices:idx};
}

