export const trailWidth=4.5, trailStartZ=-2260;
export const valleyTrailX=(seed,z)=>730+74*Math.sin((z+1360)/277+seed%23)+36*Math.sin(z/171+seed%19);
export function summitTrail(seed,summit,rawHeight){
 const raw=[[valleyTrailX(seed,trailStartZ),trailStartZ],[798,-2450],[875,-2600],[1042,-2740],[1260,-2880],[1400,-3050],[1030,-3080],[788,-3195],[1120,-3255],[1320,-3340],[1045,-3415],[901,-3515],[...summit]];
 const anchors=raw.map(([x,z],i)=>i===0||i===raw.length-1?[x,z]:[x+25*Math.sin(seed%321*.41+i*2.31),z+15*Math.sin(seed%147*.51+i*3.83)]);
 const points=[anchors[0]];
 for(let i=1;i<anchors.length-1;i++){
  const a=anchors[i-1],p=anchors[i],b=anchors[i+1];
  const A=Math.hypot(p[0]-a[0],p[1]-a[1]),B=Math.hypot(b[0]-p[0],b[1]-p[1]),cut=Math.min(39,A*.24,B*.24);
  const s=p.map((v,k)=>v+(a[k]-v)*cut/A),e=p.map((v,k)=>v+(b[k]-v)*cut/B);
  for(let k=0;k<=6;k++){const t=k/6;points.push(p.map((v,q)=>(1-t)**2*s[q]+2*t*(1-t)*v+t*t*e[q]));}
 }
 points.push(anchors.at(-1));
 let length=0;
 const spans=points.slice(1).map((b,i)=>{const a=points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),start=length;length+=len;return {a,b,dx,dz,len,start};});
 const base=rawHeight(...points[0]),rise=600-base;
 function grade(distance){
  const u=Math.max(0,Math.min(1,distance/length));
  // A gentle start, sustained switchback grade, and a nearly level finish.
  return base+rise*(.26*u+.74*u*u*(3-2*u));
 }
 function sample(distance){
  const d=Math.max(0,Math.min(length,distance)),s=spans.find(v=>d<=v.start+v.len+1e-8)??spans.at(-1),t=(d-s.start)/s.len;
  return [s.a[0]+s.dx*t,grade(d),s.a[1]+s.dz*t];
 }
 function nearest(x,z){
  let out=null,bestSq=Infinity;
  for(const s of spans){
   const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(z-s.a[1])*s.dz)/(s.len*s.len)));
   const ex=x-s.a[0]-s.dx*t,ez=z-s.a[1]-s.dz*t,sq=ex*ex+ez*ez;
   if(sq<bestSq){bestSq=sq;out=s.start+s.len*t;}
  }
  return {offset:Math.sqrt(bestSq),distance:out,height:grade(out)};
 }
 return {seed,length,points,spans,grade,sample,nearest};
}
export function trailMesh(trail){
 const vertices=[],faces=[];
 const positions=[...new Set([...trail.spans.map(s=>s.start),...Array.from({length:Math.ceil(trail.length/3)},(_,i)=>i*3),trail.length])].sort((a,b)=>a-b).filter((d,i,a)=>i===0||d-a[i-1]>.012);
 for(const [i,d] of positions.entries()){
  const p=trail.sample(d),a=trail.sample(d-.8),b=trail.sample(d+.8),dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
  for(const side of [-1,1]){
   const w=(trailWidth+.40*Math.sin(d/19)+.19*Math.cos(d/7))*side;
   vertices.push({id:'v'+vertices.length,position:[p[0]-dz/len*w,p[1]+.17,p[2]+dx/len*w]});
  }
  if(i){const j=2*i;for(const q of [[j-2,j-1,j],[j-1,j+1,j]])faces.push({id:'f'+faces.length,vertices:q.map(v=>'v'+v)});}
 }
 return {vertices,faces,attributes:[]};
}
