// The geometry and movement limits share the same cave section.
export const caveSpec=Object.freeze({back:397,mouth:540,approach:610,z:-1470});
const clamp=(t)=>Math.max(0,Math.min(1,t));
export function caveSection(x){
 const {back,mouth,z}=caveSpec,t=clamp((mouth-x)/(mouth-back));
 return {z:z+5.5*Math.sin(t*6.3),half:8.8+Math.sin(t*Math.PI)**2*10+2.1*Math.sin(t*11)**2,roof:13.6+Math.sin(t*Math.PI)**2*11};
}
export function caveFloor(x,base){return base+Math.max(0,Math.min(213,610-x))*.128;}
export function caveMesh(base){
 const {back,mouth}=caveSpec,vertices=[],faces=[];
 const put=(p)=>{const id='v'+vertices.length;vertices.push({id,position:p});return id;};
 const tri=(a,b,c)=>faces.push({id:'f'+faces.length,vertices:[a,b,c]});
 const rows=40,arcs=24,rings=[];
 for(let i=0;i<=rows;i++){
  const t=i/rows,x=mouth-(mouth-back)*t,sec=caveSection(x),floor=caveFloor(x,base),inside=[],shell=[];
  for(let j=0;j<=arcs;j++){
   const a=Math.PI*j/arcs, k=Math.sin(a),c=Math.cos(a);
   const wobble=(.65*Math.sin(j*1.71+i*.26)+.44*Math.cos(j*2.39-i*.49))*k;
   inside.push(put([x,floor+k*(sec.roof+wobble),sec.z+c*(sec.half+wobble)]));
   const rim=3+Math.sin(t*8.9)*1.3+Math.sin(j*2.9+i*.85)*1.4;
   const flanks=4.8*Math.sin(a*3.72+t*4.3)+3.5*Math.sin(a*6.9-t*14.2);
   shell.push(put([x+Math.exp(-i*.21)*(2.7*Math.sin(j*.66)+1.1*flanks-3.1),floor+k*(sec.roof+10+rim+flanks)-2.4,sec.z+c*(sec.half+14+rim+flanks*.55)]));
  }
  rings.push([inside,shell]);
  if(i)for(let j=0;j<arcs;j++)for(const k of [0,1]){const a=rings[i-1][k][j],b=rings[i-1][k][j+1],c=rings[i][k][j],d=rings[i][k][j+1];tri(a,c,b);tri(b,c,d);}
 }
 const [inside,shell]=rings[0];for(let j=0;j<arcs;j++){tri(inside[j],inside[j+1],shell[j]);tri(shell[j],inside[j+1],shell[j+1]);}
 // Strip floor; same grade as the approach. Interior surface is two-sided.
 for(let i=0;i<rows;i++){const [a]=rings[i],[b]=rings[i+1];tri(a[0],b[0],a[arcs]);tri(a[arcs],b[0],b[arcs]);}
 const [last]=rings[rows],s=caveSection(back),center=put([back-0.5,caveFloor(back,base)+s.roof*.34,s.z]);
 for(let j=0;j<arcs;j++)tri(last[j],center,last[j+1]);tri(last[arcs],center,last[0]);
 const edges=new Map(),adj=faces.map(()=>[]);
 for(const [i,f] of faces.entries())for(let j=0;j<3;j++){
  const a=f.vertices[j],b=f.vertices[(j+1)%3],key=[a,b].sort().join(':');
  const prev=edges.get(key);
  if(prev){adj[i].push([prev.i,a===prev.a]);adj[prev.i].push([i,a===prev.a]);}
  else edges.set(key,{i,a});
 }
 const flip=new Map();
 for(let i=0;i<faces.length;i++)if(!flip.has(i)){
  const walk=[i];flip.set(i,false);
  for(const f of walk)for(const [j,same] of adj[f]){
   const turn=Boolean(flip.get(f)^same);
   if(!flip.has(j)){flip.set(j,turn);walk.push(j);}
  }
 }
 for(const [i,turn] of flip)if(turn)faces[i].vertices.reverse();
 return {vertices,faces,attributes:[]};
}
