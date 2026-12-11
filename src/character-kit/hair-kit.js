// Seeded, fitted scalp shell and tapered hair locks. The rig's head bone owns
// every vertex; density/part/curl may vary without changing skin or joints.
import * as T from 'three';
import {anatomicalField} from '../animation/anatomical-surface.js';
import {HAIR_COLORS} from './recipe.js';
import {describeAge} from './life-stage.js';

const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
const config=Object.freeze({
 shorn:{volume:.0034,locks:16,lift:.002,max:1.25},
 crop:{volume:.0098,locks:53,lift:.010,max:1.35},
 'close-curls':{volume:.012,locks:67,lift:.014,max:1.33},
 waves:{volume:.018,locks:54,lift:.022,max:1.37},
 braid:{volume:.011,locks:51,lift:.0125,max:1.44},
 topknot:{volume:.0125,locks:50,lift:.014,max:1.37},
});
function seedValue(seed,i,channel=0){
 let x=(seed^Math.imul(i+1,0x9e3779b9)^Math.imul(channel+1,0x85ebca6b))>>>0;
 x=Math.imul(x^(x>>>16),0x21f0aaad)>>>0;
 x=Math.imul(x^(x>>>15),0x735a2d97)>>>0;
 return ((x^(x>>>15))>>>0)/4294967296;
}
export function resolveHairDesign(recipe){
 const {seed,hair:style,hairColor}=recipe;
 const p=recipe.hairAxes??{},n=(i)=>seedValue(seed,i,73);
 return Object.freeze({seed,style,hairColor,age:recipe.age,
  density:p.density??mix(.77,1.24,n(0)),curl:p.curl??mix(.67,1.39,n(1)),
  part:p.part??mix(-.91,.91,n(2)),length:p.length??mix(.87,1.19,n(3))});
}
// The scalp fit starts from the same canonical volume as the body. The
// first intersection is bracketed, rather than deriving a loose oval.
const C=[0,2.01,.008];
function scalpFit(theta,phi){
 const s=Math.sin(phi),v=[Math.sin(theta)*s,Math.cos(phi),-Math.cos(theta)*s];
 let a=.018,b=.191;
 for(let i=0;i<10;i++){
  const d=(a+b)*.5;
  if(anatomicalField(C[0]+v[0]*d,C[1]+v[1]*d,C[2]+v[2]*d)<0)a=d;else b=d;
 }
 return {v,root:v.map((n,i)=>C[i]+n*(a+b)*.5)};
}
function outline(theta,p,cfg){
 const front=(1+Math.cos(theta))*.5,temple=Math.sin(theta)**2;
 // Optional deep temple recess and a seeded, very shallow asymmetry.
 return cfg.max + .247*(1-front) - .310*front**3-.228*temple**3
  +.046*p.part*Math.sin(theta)*front + .013*Math.sin(theta*4+p.part*2.7)*front;
}
// A sparse buried pigment layer fills tiny triangular seams, but never
// paints the forehead. Its support is bounded by the same scalp outline.
export function hairUndercoat(p,x,y,z){
 const cfg=config[p.style];if(!cfg||y<1.99)return 0;
 const theta=Math.atan2(x,-z+C[2]),phi=Math.atan2(Math.hypot(x,z-C[2]),y-C[1]);
 const margin=(outline(theta,p,cfg)-phi)/.12;
 return smooth(clamp(margin,0,1))*(p.style==='shorn'?.62:.88);
}
function shellPosition(theta,u,p,cfg,amount=cfg.volume){
 const phi=outline(theta,p,cfg)*u,scalp=scalpFit(theta,phi);
 const crown=Math.max(0,Math.cos(phi))**1.55,partDistance=Math.abs(Math.sin(theta)*Math.sin(phi)-p.part*.23);
 const crease=1-.32*Math.exp(-((partDistance/.069)**2));
 // Thickness runs to a thin, partly buried rim. On coarse NPC surfaces
 // the 5 mm minimum shell stand-off handles low-poly shrink without z-fight.
 const grain=(.5*Math.sin(theta*15+u*9+p.part*2.7)+.33*Math.sin(theta*22-u*6+p.part)+.17*Math.sin(theta*7-u*8))*Math.sin(Math.PI*u)*.0028;
 const profile=-.006 + .013*smooth(clamp((1-u)*8,0,1)) + amount*(.51+.49*crown)*crease*smooth(clamp((1-u)*6,0,1)) + grain;
 return {world:scalp.root.map((v,i)=>v+scalp.v[i]*profile),dir:scalp.v,normalDistance:profile,root:scalp.root};
}
function makeBuffer(pos,idx,col){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
 geometry.setIndex(idx);geometry.computeVertexNormals();geometry.computeBoundingSphere();geometry.computeBoundingBox();
 return geometry;
}
const tint=(shade,col)=>col.push(shade,shade*.986,shade*.974);
function capGeometry(p,cfg,project,large){
 const N=large?48:24,R=large?10:6,pos=[],indices=[],color=[];
 const append=(theta,u)=>{
  const q=shellPosition(theta,u,p,cfg,p.length*cfg.volume),big=Math.cos(theta*14+u*9+p.part*1.5),
   small=Math.sin(theta*37-u*19+seedValue(p.seed,0)*6);
  pos.push(...project(q.world));tint(.61+.14*big*.27+.085*small*.24+.13*(1-u),color);
 };
 append(0,0);
 for(let j=1;j<=R;j++)for(let i=0;i<N;i++)append(i*tau/N,j/R);
 for(let i=0;i<N;i++)indices.push(0,1+(i+1)%N,1+i);
 for(let j=1;j<R;j++){
  const a=1+(j-1)*N,b=a+N;
  for(let i=0;i<N;i++){const n=(i+1)%N;indices.push(a+i,b+n,b+i,a+i,a+n,b+n);}
 }
 return makeBuffer(pos,indices,color);
}
function buildStrand(strands,pos,col,idx,project,high){
 const ring=high?7:5;
 for(const strand of strands){
  const start=pos.length/3,L=strand.points.length;
  for(let i=0;i<L;i++){
   const {center,width,thickness}=strand.points[i];
   const prev=strand.points[Math.max(0,i-1)].center,next=strand.points[Math.min(L-1,i+1)].center;
   const t=new T.Vector3().fromArray(next).sub(new T.Vector3().fromArray(prev)).normalize();
   const normal=new T.Vector3().fromArray(strand.normal);
   if(Math.abs(normal.dot(t))>.94)normal.set(0,0,1);
   if(Math.abs(normal.dot(t))>.94)normal.set(1,0,0);
   const ax=normal.cross(t).normalize(),ay=new T.Vector3().crossVectors(t,ax);
   for(let k=0;k<ring;k++){
    const a=k/ring*tau,v=new T.Vector3(...center).addScaledVector(ax,Math.cos(a)*width).addScaledVector(ay,Math.sin(a)*thickness);
    pos.push(...project(v.toArray()));tint(mix(.79,1.30,strand.glint)*(.795+.21*Math.sin(i/L*Math.PI))*(.86+.14*Math.cos(a*2+strand.roll)),col);
    if(i){const b=start+(i-1)*ring,r=b+k,n=b+(k+1)%ring;idx.push(r,n,n+ring,r,n+ring,r+ring);}
   }
  }
  const end=start+(L-1)*ring;
  for(let k=1;k<ring-1;k++)idx.push(start,start+k+1,start+k,end,end+k,end+k+1);
 }
}
function flowLocks(p,cfg,high){
 const result=[],count=Math.min(75,Math.round(cfg.locks*p.density)),sections=high?10:6;
 // Emit a stable subset at lower detail. Root locations never re-roll with LOD.
 for(let i=0;i<count;i++){
  if(!high&&i%2)continue;
  const n=c=>seedValue(p.seed,i,c);
  const theta=(i*.61803398875+n(0)*.07)*tau;
  const u=mix(.13,.843,Math.sqrt(n(1)));
  const curl=p.style==='close-curls',wave=p.style==='waves',shorn=p.style==='shorn';
  const sign=Math.sin(theta)+p.part*.49>=0?1:-1,rot= n(4)*tau;
  const width=(shorn?.0037:curl?.0077:.0094)*mix(.72,1.27,n(2));
  const sweep=(shorn?.15:curl?.52:wave?1.0:.63)*p.length*mix(.60,1.25,n(3));
  const lift=cfg.lift*p.length*mix(.67,1.24,n(5));
  const points=[];
  for(let k=0;k<=sections;k++){
   const t=k/sections,w=smooth(t),rise= Math.sin(Math.PI*t)**.94;
   const a=theta+sign*sweep*w*(.55+.45*u)+(curl?Math.sin(t*tau*p.curl+rot)*.12*Math.sin(Math.PI*t):wave?Math.sin(t*tau*.82*p.curl+rot)*.105*rise:0);
   const d=clamp(u+(shorn?.08:curl?.12:.291)*w*mix(.8,1.19,n(6)) + (curl?.030*Math.sin(t*tau*p.curl+rot)*rise:0),.05,.985);
   const q=shellPosition(a,d,p,cfg,p.length*cfg.volume);
   // Every root starts inside its own cap. The lock arcs out before tapering
   // into the cap at the tip rather than hovering over the skull.
   const extra=lift*rise*(curl?.81+.19*Math.sin(t*tau*.94*p.curl+rot):.95) - .009*(1-w) -.007*w;
   const center=q.world.map((v,j)=>v+q.dir[j]*extra);
   const taper=Math.max(.07,Math.sin(Math.PI*(.05+t*.94))**.60);
   points.push({center,width:width*taper,thickness:width*taper*(shorn?.40:curl?.87:.60)});
  }
  result.push({points,normal:scalpFit(theta,outline(theta,p,cfg)*u).v,roll:rot,glint:n(7)});
 }
 return result;
}
function longStrands(p,high){
 if(p.style!=='braid'&&p.style!=='topknot')return [];
 const knot=p.style==='topknot',segments=high?31:18,base=scalpFit(p.part*.37+Math.PI,knot?.41:.78).root;
 const width=(knot?.0185:.016)*mix(.82,1.16,p.density-.57),drift=p.part*.032,length=p.length;
 return Array.from({length:3},(_,j)=>({
  glint:.42+j*.22,roll:j*2.094,normal:[0,0,1],
  points:Array.from({length:segments+1},(_,i)=>{
   const t=i/segments,angle=j*tau/3+t*(knot?tau*1.65:tau*3.22*p.curl),r=(knot?.043:.0205)*(1-.53*t)*smooth(clamp(t*5,0,1)),
    a=knot?.046*Math.sin(Math.PI*t)-.019*t:-.265*length*t,z=knot?.012+.020*Math.sin(Math.PI*t): .023+.118*Math.sin(t*Math.PI*.57);
   const radius=Math.max(.0013,width*(.70+.30*Math.sin(Math.PI*clamp(t*1.04,0,1)))*(1-.76*t**2));
   return {center:[base[0]+drift*t+Math.cos(angle)*r,base[1]+a+Math.sin(angle)*r*(knot?.82:.20),base[2]+z*t+Math.sin(angle)*r*.82],width:radius,thickness:radius*.87};
  })
 }));
}
export function createProceduralHair({recipe,map,lod='hero'}){
 if(!['hero','crowd'].includes(lod))throw Error('Unknown hair detail: '+lod);
 const p=resolveHairDesign(recipe);
 if(p.style==='bald')return null;
 const cfg=config[p.style];if(!cfg)throw Error('Unsupported hairstyle: '+p.style);
 const high=lod==='hero',pivot=map.project(0,1.99,0),project=q=>map.project(...q).map((v,i)=>v-pivot[i]);
 const group=new T.Group(),tone=new T.Color(HAIR_COLORS[p.hairColor]);
 if(p.age!==undefined)tone.lerp(new T.Color('#b5aaa0'),describeAge(p.age).aging*.66);
 const mat=new T.MeshStandardMaterial({color:tone,vertexColors:true,roughness:p.style==='shorn'?.85:.69,side:T.DoubleSide});
 const scalp=new T.Mesh(capGeometry(p,cfg,project,high),mat);scalp.name='Hair · fitted scalp';
 const strands=[...flowLocks(p,cfg,high),...longStrands(p,high)],vertices=[],color=[],index=[];
 buildStrand(strands,vertices,color,index,project,high);
 group.name='Seeded Hair · '+p.style;group.add(scalp);
 if(vertices.length){const locks=new T.Mesh(makeBuffer(vertices,index,color),mat);locks.name='Hair · tapered lock bundles';group.add(locks);}
 group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 group.userData={kit:'roj.seeded-hair/1',lod,recipe:p,strands:strands.length,skinFit:'canonical signed distance + live head deformation'};
 return group;
}
