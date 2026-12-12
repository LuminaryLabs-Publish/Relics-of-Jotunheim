// Optional fields → editable preview mesh. Resampled, not a lossless inverse.
// Adapted marching tetrahedra: six tetrahedra share the same cube diagonal.
const corner=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tet=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
export function extractIsoSurface(field,{iso=0}={}){
 if(!field.signed&&!iso)throw Error('Zero extraction needs a signed field; use a positive offset for unsigned shells');
 if(!Number.isFinite(iso))throw Error('Isovalue must be finite');
 const [nx,ny,nz]=field.dims,lo=field.origin,ds=field.step,points=[],face=[],memo=new Map();
 function crossing(p,q){
  const t=(p.d-iso)/(p.d-q.d),near=t<1e-10?p:t>1-1e-10?q:null;
  const key=near?'v'+near.i:Math.min(p.i,q.i)+':'+Math.max(p.i,q.i);
  if(memo.has(key))return memo.get(key);
  const index=points.length/3;memo.set(key,index);
  points.push(...p.xyz.map((v,i)=>v+(q.xyz[i]-v)*t));return index;
 }
 function triangle(a,b,c,out){
  if(a===b||a===c||b===c)return;
  const ai=a*3,bi=b*3,ci=c*3,u=[points[bi]-points[ai],points[bi+1]-points[ai+1],points[bi+2]-points[ai+2]],
      v=[points[ci]-points[ai],points[ci+1]-points[ai+1],points[ci+2]-points[ai+2]],
      n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  if(n[0]*n[0]+n[1]*n[1]+n[2]*n[2]<ds**4*1e-15)return;
  if(n.reduce((acc,q,i)=>acc+q*(out[i]-points[ai+i]),0)<0)face.push(a,c,b);else face.push(a,b,c);
 }
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  const p=corner.map(([u,v,w])=>{
   const ax=x+u,ay=y+v,az=z+w,i=ax+nx*(ay+ny*az);
   return {i,d:field.values[i],xyz:[lo[0]+ax*ds,lo[1]+ay*ds,lo[2]+az*ds]};
  });
  if(p.every(q=>q.d>=iso)||p.every(q=>q.d<iso))continue;
  for(const a of tet){
   const group=a.map(i=>p[i]),ins=group.filter(q=>q.d<iso),outs=group.filter(q=>q.d>=iso);
   if(!ins.length||!outs.length)continue;
   if(ins.length===1)triangle(...outs.map(q=>crossing(ins[0],q)),outs[0].xyz);
   else if(outs.length===1)triangle(...ins.map(q=>crossing(q,outs[0])),outs[0].xyz);
   else{
    const [w,x]=ins,[y,z]=outs;
    const a=crossing(w,y),b=crossing(w,z),c=crossing(x,y),d=crossing(x,z);
    triangle(a,b,c,y.xyz);triangle(b,d,c,z.xyz);
   }
  }
 }
 return {positions:Float32Array.from(points),indices:Uint32Array.from(face)};
}
export function toOBJ(mesh,comment='Grid-derived isosurface'){
 let s='# '+comment.replace(/[\r\n]+/g,' ')+'\n';
 for(let i=0;i<mesh.positions.length;i+=3)s+='v '+mesh.positions[i]+' '+mesh.positions[i+1]+' '+mesh.positions[i+2]+'\n';
 for(let i=0;i<mesh.indices.length;i+=3)s+='f '+(mesh.indices[i]+1)+' '+(mesh.indices[i+1]+1)+' '+(mesh.indices[i+2]+1)+'\n';
 return s;
}
export function readTriOBJ(text){
 const positions=[],indices=[];
 for(const line of text.split(/\r?\n/)){
  const [tag,...row]=line.split('#')[0].trim().split(/\s+/);
  if(tag==='v'){if(row.length<3)throw Error('An OBJ vertex needs three coordinates');positions.push(...row.slice(0,3).map(Number));}
  else if(tag==='f'){
   if(row.length!==3)throw Error('Only triangulated OBJ is accepted; triangulate n-gons in the authoring tool first');
   const face=row.map(s=>{const i=Number(s.split('/')[0]);return i<0?positions.length/3+i:i-1;});
   indices.push(...face);
  }
 }
 return {positions,indices};
}
