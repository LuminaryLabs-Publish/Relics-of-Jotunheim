import * as T from 'three';
import {octaveNoise} from './kit-noise.js';
import {seededPlacement} from './placement-kit.js';
const vector=(x,y,z)=>new T.Vector3(x,y,z), up=vector(0,1,0), tau=Math.PI*2;
const palette={wood:['#514239','#5d4434','#615049'],tree:['#334f40','#3b5f4b','#4b6852'],shrub:[['#405638','#647740','#89955b'],['#514632','#8b5c3a','#b08552'],['#42645b','#658578','#90a393']]};
class Parts{
 constructor(){this.p=[];this.c=[];this.i=[];}
 v(p,c){const a=this.p.length/3;this.p.push(...p);this.c.push(c.r,c.g,c.b);return a;}
 tri(a,b,c){this.i.push(a,b,c);}
 geometry(maxRadius){
  let radius=0;for(let i=0;i<this.p.length;i+=3)radius=Math.max(radius,Math.hypot(this.p[i],this.p[i+2]));
  if(radius>maxRadius){const k=maxRadius/radius;for(let i=0;i<this.p.length;i+=3){this.p[i]*=k;this.p[i+2]*=k;}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
}
function stem(mesh,ends,r0,r1,color,n=5){
 const u=ends.at(-1).clone().sub(ends[0]).normalize(),a=vector(1,0,0);if(Math.abs(u.x)>.8)a.set(0,0,1);
 a.cross(u).normalize();const b=u.clone().cross(a),rings=ends.map((p,k)=>{
  const r=T.MathUtils.lerp(r0,r1,k/(ends.length-1));
  return Array.from({length:n},(_,j)=>mesh.v(p.clone().addScaledVector(a,r*Math.cos(tau*j/n)).addScaledVector(b,r*Math.sin(tau*j/n)),color));
 });
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
  const q=(j+1)%n;mesh.tri(rings[k][j],rings[k][q],rings[k+1][j]);mesh.tri(rings[k][q],rings[k+1][q],rings[k+1][j]);
 }
 for(const [k,isBottom] of [[0,true],[rings.length-1,false]]){
  const c=mesh.v(ends[k],color);
  for(let j=0;j<n;j++){const q=(j+1)%n;mesh.tri(c,...(isBottom?[rings[k][q],rings[k][j]]:[rings[k][j],rings[k][q]]));}
 }
}
function leaf(mesh,a,d,len,w,col,fold){
 const s=vector(-d.z,0,d.x).normalize(),center=a.clone().addScaledVector(d,len*.43).addScaledVector(up,-fold*.22);
 const base=mesh.v(a,col.clone().multiplyScalar(.72)),l=mesh.v(center.clone().addScaledVector(s,w),col),
 right=mesh.v(center.clone().addScaledVector(s,-w*.89).addScaledVector(up,-fold*.16),col.clone().multiplyScalar(.89)),crest=mesh.v(center.clone().addScaledVector(up,fold),col.clone().multiplyScalar(1.1)),
 tip=mesh.v(a.clone().addScaledVector(d,len),col);
 mesh.tri(base,l,crest);mesh.tri(l,tip,crest);mesh.tri(base,crest,right);mesh.tri(right,crest,tip);
}
const cs=hex=>new T.Color(hex);
export function forestSpruce(recipe,far=false){
 const rnd=seededPlacement(9837+recipe*33931),m=new Parts(),h=3.35+rnd()*1.05,drift=rnd()*.17;
 const col=cs(palette.wood[recipe%3]),base=cs(palette.tree[recipe%3]),center=t=>vector(drift*t*t,h*t-.082,0);
 stem(m,[center(0),center(.48),center(1)],.155,.009,col,far?5:7);
 const tiers=far?5:7;
 for(let r=0;r<tiers;r++){
  const t=.20+r/tiers*.73+.043*(rnd()-.5),n=far?4:6;
  for(let j=0;j<n;j++){
   const az=tau*j/n+r*1.09+rnd()*.54,d=vector(Math.cos(az),0,Math.sin(az));
   const length=1.39*(1-t)**1.14*(.76+rnd()*.32+.14*octaveNoise(recipe,r*.58,j*.61,3));
   const a=center(t),mid=a.clone().addScaledVector(d,length*.55).addScaledVector(up,-.09),tip=a.clone().addScaledVector(d,length).addScaledVector(up,.055);
   if(!far)stem(m,[a,mid,tip],.023*(1-t)+.005,.0021,col,3);
   // Solid layered boughs read from the path; side fans preserve perforated silhouettes.
   leaf(m,a.clone().lerp(tip,.15),d.clone().addScaledVector(up,-.12).normalize(),length*.92,
    .062+length*(far?.219:.203),base.clone().multiplyScalar(.78+r*.033),far?.036+length*.040:.044+length*.057);
   leaf(m,a.clone().lerp(tip,.29).addScaledVector(up,.045),d.clone().addScaledVector(up,.17).normalize(),length*.73,
    .053+length*.17,base.clone().multiplyScalar(.89+r*.034),.05);
   for(let k=1;k<=(far?2:3);k++){
    const s=k/(far?2.6:3.8),hub=a.clone().lerp(tip,s).addScaledVector(up,-.07*Math.sin(s*Math.PI));
    for(const side of [-1,1]){
     const angle=az+side*(.48+rnd()*.52),leafDir=vector(Math.cos(angle),.16+rnd()*.27,Math.sin(angle)).normalize();
     const cr=base.clone().multiplyScalar(.63+.36*s+.25*rnd());
     leaf(m,hub,leafDir,length*(.30+.22*rnd())*(1-s*.52)+.09,.050+length*.19*(1-s*.56),cr,.03+length*.055);
    }
   }
  }
 }
 for(let i=0;i<4;i++){
  const a=i*2.39996+recipe*.21,anchor=center(.862+.031*i),reach=(.16+.015*(3-i));
  leaf(m,anchor,vector(Math.cos(a)*.64,.77,Math.sin(a)*.64).normalize(),reach,.034+.010*(3-i),base.clone().multiplyScalar(1.09+.055*i),.023);
 }
 return m.geometry(1.16);
}
export function shrubGeometry(recipe,far=false){
 const rnd=seededPlacement(31617+recipe*71091),m=new Parts(),kind=recipe%3;
 const wood=cs(palette.wood[kind]),colors=palette.shrub[kind].map(cs);
 const h=(kind===0?.82:kind===1?1.18:.72)*(.83+.34*rnd()),n=far?6:9;
 for(let i=0;i<n;i++){
  const t=tau*i/n+.74*rnd(),d=vector(Math.cos(t),0,Math.sin(t)),span=.27+rnd()*.29,stemH=h*(.64+.36*rnd());
  const a=vector(.035*d.x,-.055,.035*d.z),mid=d.clone().multiplyScalar(span*.35);mid.y=stemH*.55;
  const tip=d.clone().multiplyScalar(span);tip.y=stemH;
  if(!far)stem(m,[a,mid,tip],.016,.003,wood,4);
  for(let j=0;j<(far?3:5);j++){
   const s=.35+.63*j/(far?3:5),p=s<.55?a.clone().lerp(mid,s/.55):mid.clone().lerp(tip,(s-.55)/.45);
   for(const side of [-1,1]){
    const ang=t+side*(.39+rnd()*1.24);
    const dir=vector(Math.cos(ang),.20+rnd()*.67,Math.sin(ang)).normalize();
    const c=colors[Math.floor(rnd()*colors.length)].clone().multiplyScalar(.77+.34*s);
    leaf(m,p,dir,(kind===2?.29:.22)*(1.09-s*.44)*(.75+.48*rnd()),(kind===2?.069:kind===1?.061:.091)*(far?1.12:1),c,far?.018:.027);
   }
  }
 }
 return m.geometry(.83);
}
export function thicketMaterial(){
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.95,metalness:0});material.forceSinglePass=true;
 return material;
}
