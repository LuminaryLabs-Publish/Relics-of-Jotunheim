import * as THREE from 'three';
import { octaveNoise } from './kit-noise.js';

const TAU=Math.PI*2;
const profiles=[
 // plinth / shoulder / shaft / crown, all on one welded surface
 [[0,.85],[.095,1],[.16,.82],[.24,.73],[.70,.62],[.81,.73],[.88,.61],[1,.24]],
 [[0,.84],[.10,.98],[.15,.88],[.23,.79],[.64,.84],[.78,.89],[.84,.75],[1,.35]],
 [[0,.85],[.09,1],[.17,.76],[.29,.59],[.64,.66],[.73,.87],[.81,.97],[.91,.78],[1,.57]],
 [[0,.84],[.093,1],[.15,.81],[.23,.72],[.50,.69],[.68,.78],[.87,.95],[.93,.80],[1,.73]],
 [[0,.77],[.07,1],[.15,.86],[.25,.71],[.48,.85],[.70,.83],[.82,.63],[.93,.47],[1,.39]],
];
const silNames=['spire','obelisk','drum-cap','standing slab','crown fork'];
const glyphNames=['stacked-chevron','diamond-chain','forked-stave','crossed-stave','ladder-stave'];
const themes=['iron granite','frost slate','lichen basalt','sand granite'];
const colors=themes.map((_,k)=>new THREE.Color(['#77726c','#606e78','#52605c','#7f7460'][k]));
const frost=new THREE.Color('#bdccd2'), shade=new THREE.Color('#2c3031'), highlight=new THREE.Color('#aca494');
const smooth=(a,b,t)=>THREE.MathUtils.smoothstep(t,a,b);
const mix=(x,y,t)=>x+(y-x)*t;
const dist=(x,y,ax,ay,bx,by)=>{
 const u=bx-ax,v=by-ay,t=Math.min(1,Math.max(0,((x-ax)*u+(y-ay)*v)/(u*u+v*v)));
 return Math.hypot(x-ax-u*t,y-ay-v*t);
};
function stroke(x,y,k){
 const seg=(...nodes)=>{let d=Infinity;for(let i=0;i<nodes.length-1;i++)d=Math.min(d,dist(x,y,...nodes[i],...nodes[i+1]));return d;};
 switch(k){
  case 0:return Math.min(...[.18,.43,.68].map(q=>seg([-.35,q],[0,q+.15],[.35,q])));
  case 1:return Math.min(...[.27,.68].map(q=>seg([0,q-.18],[.30,q],[0,q+.18],[-.30,q],[0,q-.18])));
  case 2:return Math.min(seg([0,.1],[0,.84]),seg([-.35,.75],[0,.49],[.35,.75]),seg([-.25,.39],[0,.25],[.25,.39]));
  case 3:return Math.min(seg([-.32,.22],[.32,.78]),seg([.32,.22],[-.32,.78]),seg([-.29,.12],[.29,.12]),seg([-.29,.88],[.29,.88]));
  default:return Math.min(seg([-.21,.13],[-.21,.86]),seg([.21,.13],[.21,.86]),...[.19,.39,.59,.8].map(q=>seg([-.21,q],[.21,q])));
 }
}
function radiusAt(profile,t){
 for(let i=1;i<profile.length;i++)if(t<=profile[i][0]){
  const [a,l]=profile[i-1],[b,r]=profile[i];
  const f=(t-a)/(b-a);
  // Nearly linear faces ending in a small eased bevel, rather than abrupt ring steps.
  const k=f*f*(3-2*f);
  return mix(l,r,mix(f,k,.45));
 }
 return profile.at(-1)[1];
}
export function makeR7Totem(index,{lod=0}={}){
 if(!Number.isInteger(index)||index<0||index>=100||![0,1].includes(lod))throw new RangeError('Expected totem index 0–99 and lod 0 or 1');
 const family=Math.floor(index/20),glyph=Math.floor(index/4)%5,theme=index%4;
 const seed=(0x741999f^Math.imul(index+1,0x9e3779b9))>>>0;
 const N=(s,x,y)=>octaveNoise(seed^s,x,y,4);
 const H=1.69+family*.13+glyph*.08+theme*.065+.12*N(2,7,2);
 const R=[.45,.48,.52,.57,.65][family]*(.91+.10*theme/3+.075*N(51,3,9));
 const stretch=[.89,.77,.93,.56,.82][family];
 const skew=.12*N(32,2,5),axisRotation=.075*N(51,12,4);
 const slices=lod?24:56, rows=lod?21:48;
 const positions=[], colorsArray=[], indices=[],c=new THREE.Color();
 const vertex=(x,y,z,color)=>{const idx=positions.length/3;positions.push(x,y,z);colorsArray.push(color.r,color.g,color.b);return idx;};
 for(let j=0;j<=rows;j++){
  const t=j/rows,p=radiusAt(profiles[family],t), shoulder=smooth(.16,.24,t)*(1-smooth(.78,.86,t));
  for(let i=0;i<slices;i++){
   const phi=i/slices*TAU;
   // Spend angular samples on the two carved faces, without adding polygons.
   const a=phi-.23*Math.sin(2*phi),sa=Math.sin(a),ca=Math.cos(a);
   const slab=[.16,.14,.06,.22,.14][family];
   // Rounded polygon cross-sections, fractured subtly with bounded wrapped fBm.
   const harmonic=Math.cos(a*4),grain=N(42,ca*2.7+t*.3,sa*2.7+t*1.8);
   let r=R*p*(1+slab*harmonic+.095*grain+.021*N(79,ca*11.7+t*13,sa*11.7+t*3));
   const span=Math.atan2(sa,Math.abs(ca));
   const gx=span/.88,gy=(t-.25)/.48;
   const ink=(1-smooth(.042,.128,stroke(gx,gy,glyph)))*shoulder;
   const outer=(1-smooth(.09,.19,stroke(gx,gy,glyph)))*shoulder;
   const frame=(1-smooth(.014,.050,Math.abs(Math.abs(gx)-.48)))*smooth(.12,.26,gy)*(1-smooth(.76,.9,gy));
   // Relief and inscription depth are in the mesh, not image decals.
   r+=outer*.026-ink*.081+frame*.018;
   const band=(1-smooth(.016,.040,Math.abs(t-.205)))*.021+(1-smooth(.014,.039,Math.abs(t-.79)))*.03;
   r+=band;
   const facing=a+axisRotation*t;
   const crown=smooth(.82,1,t),tip=[.05,.06,.038,.067,.14][family];
   const chisel=family===4?(.45*Math.cos(a*2)+.33*Math.cos(a*4+1)):(.47*Math.sin(a+theme)+.21*grain);
   const y=t*H+crown*tip*chisel;
   c.copy(colors[theme]).multiplyScalar(.92+.16*grain);
   // Widen tonal (not physical) glyph coverage at the distant tier so
   // a carving remains distinct before the individual grooves resolve.
   const legible=lod?(1-smooth(.052,.168,stroke(gx,gy,glyph)))*shoulder:ink;
   c.lerp(shade,legible*(lod?.58:.52));
   c.lerp(highlight,outer*(lod?.17:.12)+frame*.09);
   const snow=smooth(.28,.67,N(86,ca*3.8+t*6.0,sa*3.8+t*7.2)+crown*.45+(theme===1?.15:0))*(.20+crown*.55);
   c.lerp(frost,snow);
   vertex(Math.cos(facing)*r+skew*t*t,y,-Math.sin(facing)*r*stretch,c);
  }
 }
 for(let j=0;j<rows;j++)for(let i=0;i<slices;i++){
  const k=(i+1)%slices,a=j*slices+i,b=j*slices+k,c=(j+1)*slices+k,d=(j+1)*slices+i;
  indices.push(a,b,d,b,c,d);
 }
 // Both caps are connected to the ring vertices with no UV split.
 const bot=vertex(0,0,0,colors[theme].clone().multiplyScalar(.77));
 const top=vertex(skew,H+.018,0,colors[theme].clone().lerp(frost,.39));
 for(let i=0;i<slices;i++){
  const j=(i+1)%slices;indices.push(bot,j,i,top,rows*slices+i,rows*slices+j);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colorsArray,3));
 geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
 const xz=positions.reduce((m,x,i)=>i%3===0?Math.max(m,Math.hypot(x,positions[i+2])):m,0);
 geo.userData={index,seed,lod,silhouette:silNames[family],glyph:glyphNames[glyph],finish:themes[theme],footprintRadius:xz,height:geo.boundingBox.max.y,triangles:indices.length/3};
 return geo;
}
export function makeR7TotemMaterial(){
 const mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:.91});
 mat.name='Engraved totem · dielectric stone';
 return mat;
}
