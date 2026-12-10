// Closed indexed skyline terrain. Ridge skeletons define shape before erosive detail.
import * as T from 'three';
import {octaveNoise} from './kit-noise.js';

const TAU=2*Math.PI, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const sm=(a,b,v)=>{const x=clamp((v-a)/(b-a));return x*x*(3-2*x);};
const mix=(a,b,t)=>a+(b-a)*t;
export const mountainFamilies=['Horn','Escarpment','Saddle','Sawtooth','Massif'];

function generator(s){
 return ()=>{s=(s+0x6d2b79f5)|0;let z=Math.imul(s^s>>>15,1|s);z^=z+Math.imul(z^z>>>7,61|z);return ((z^z>>>14)>>>0)/4294967296;};
}
function finite(v,fallback){const x=Number(v??fallback);return Number.isFinite(x)?x:fallback;}
export function mountainRecipe(index,controls={}){
 if(!Number.isInteger(index)||index<0||index>=100)throw new RangeError('mountain index must be 0–99');
 const family=index%5, seed=(Math.imul(index+1,0x9e3779b1)^0x529aff17)>>>0, rand=generator(seed), r=(a,b)=>mix(a,b,rand());
 const angle=r(0,TAU), squash=r(.61,.96), relief=r(.86,1.29), drift=r(-.16,.18);
 const skeletons=[
  [[-.17,.12,1,.85,.88,1.82],[.29,-.20,.60,.64,.55,1.75]],
  [[-.16,-.09,1,.93,.68,1.62],[.30,.03,.86,.74,.50,1.85]],
  [[-.40,.02,1,.62,.73,1.59],[.33,-.08,.91,.59,.73,1.62]],
  [[-.45,-.10,.86,.54,.62,1.43],[-.09,.09,1,.60,.72,1.40],[.32,-.05,.81,.54,.54,1.59]],
  [[-.25,-.12,1,.88,.74,2.10],[.20,.05,.91,.83,.85,2.12],[.17,-.38,.67,.57,.55,1.89]]
 ];
 const summits=skeletons[family].map(([x,z,h,a,b,p])=>({x:x+r(-.075,.075),z:z+r(-.078,.078),h:h*r(.93,1.09),a:a*r(.89,1.15),b:b*r(.94,1.16),p:p+r(-.15,.18),tilt:r(-.29,.29)}));
 return {index,seed,family:mountainFamilies[family],familyIndex:family,angle,squash,relief,drift,summits,
  cadence:3+Math.floor(r(0,4)),phase:r(0,TAU),ledge:r(-.65,.65),cold:r(.43,.80),
  erosion:clamp(finite(controls.erosion,r(.38,.76))),layers:Math.round(clamp(finite(controls.layers,r(2,5)),1,6)),snow:clamp(finite(controls.snow,r(.34,.78)))};
}

export function makeR7Mountain(index,{lod=0,controls}={}){
 if(lod!==0&&lod!==1)throw new RangeError('mountain lod must be 0 or 1');
 const d=mountainRecipe(index,controls), sectors=lod?32:56, rings=lod?9:19;
 const positions=[], colors=[], faces=[], samples=[];
 const rotC=Math.cos(d.angle), rotS=Math.sin(d.angle), ground=-.08;
 const shades=[new T.Color('#59636c'),new T.Color('#7e8787'),new T.Color('#a6aaa0'),new T.Color('#d4e3e7')];
 const shape=(ux,uz)=>{
  const radius=Math.hypot(ux,uz), angle=Math.atan2(uz,ux);
  const warp=octaveNoise(d.seed^71,ux*2.8+8,uz*2.8-2,2);
  const base=(1-sm(.62,1,radius))*(.22 + .13*Math.cos(angle*2+d.phase)*radius+.06*warp);
  const contributions=d.summits.map(s=>{
   const px=ux-s.x-.08*warp,pz=uz-s.z;
   const q=Math.hypot((px+pz*s.tilt)/s.a,pz/s.b);
   const shape=clamp(1-q)**(s.p*.62);
   return s.h*(shape**.64)*(.83+.17*(1-sm(.1,1,q)));
  }).sort((a,b)=>b-a);
  const top=contributions[0], shoulder=contributions[1]??0;
  const bridge=.16*shoulder*sm(.15,.68,top)+.10*Math.min(top,shoulder);
  let h=base+top+bridge;
  // Washouts widen toward the skirts; linked to the summit/ridge field, not vertical glitter.
  const fan=Math.abs(Math.sin(angle*d.cadence+d.phase+.70*warp+.26*Math.sin(angle*3)));
  const scree=sm(.10,.47,radius)*(1-sm(.72,1,radius));
  h-=.18*d.erosion*scree*(1-fan)**2;
  h+=.10*d.erosion*scree*(fan**4-.15);
  const strata=ux*.48+uz*d.ledge+h*.86;
  const stratum=Math.sin(strata*27+.7*warp);
  h+=d.erosion*.046*sm(.18,.64,h)*(1-sm(.72,1,radius))*Math.tanh(2.7*stratum);
  if(d.familyIndex===1){
   const edge=ux*.19-uz+.14*warp;
   h*=mix(.60,1,sm(-.18,.045,edge));
  }
  const fine=octaveNoise(d.seed^0x7cc43,ux*5+11,uz*5+d.drift,d.layers);
  h=(h+.066*d.erosion*fine*(.30+.70*sm(.10,.42,h)))*d.relief*(1-sm(.70,1,radius));
  return {h:Math.max(0,h),strata,grain:fine,radius};
 };
 const get=(row,i)=>1+(row-1)*sectors+(i+sectors)%sectors;
 const vertex=(angle,r)=>{
  const rim=.925+.092*Math.sin(3*angle+d.phase)+.045*Math.sin(5*angle-d.phase)+.022*Math.cos(8*angle);
  const a=r*Math.cos(angle),b=r*Math.sin(angle);
  const ux=a*rim,uz=b*rim*d.squash;
  const {h,strata,grain,radius}=shape(a,b);
  const y=r>=.9999?-.015:.81*h, x=ux*rotC-uz*rotS, z=ux*rotS+uz*rotC;
  positions.push(x,y,z);samples.push({y,strata,grain,radius});
 };
 vertex(0,0);
 for(let row=1;row<=rings;row++){
  const r=row/rings;
  for(let i=0;i<sectors;i++){
   const a=(i+(row===rings?0:.16*Math.sin(i*TAU/sectors*3+row*.41)))*TAU/sectors;
   vertex(a,r);
  }
 }
 for(let i=0;i<sectors;i++)faces.push(0,get(1,i+1),get(1,i));
 for(let row=1;row<rings;row++)for(let i=0;i<sectors;i++){
  const a=get(row,i),b=get(row,i+1),c=get(row+1,i),e=get(row+1,i+1);
  if((i+row)%2)faces.push(a,e,c,a,b,e);
  else faces.push(a,b,c,b,e,c);
 }
 const bottomRow=[];
 for(let i=0;i<sectors;i++){
  const top=get(rings,i);bottomRow.push(positions.length/3);
  positions.push(positions[top*3]*.995,ground,positions[top*3+2]*.995);
  samples.push({y:ground,strata:0,grain:0,radius:1});
 }
 const anchor=positions.length/3; positions.push(0,ground,0);samples.push({y:ground,strata:0,grain:0,radius:0});
 for(let i=0;i<sectors;i++){
  const j=(i+1)%sectors;
  faces.push(get(rings,i),get(rings,j),bottomRow[i],get(rings,j),bottomRow[j],bottomRow[i]);
  faces.push(anchor,bottomRow[i],bottomRow[j]);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(faces);geo.computeVertexNormals();
 const normals=geo.getAttribute('normal');
 for(const [i,{y,strata,grain,radius}] of samples.entries()){
  const n=normals.getY(i),stripe=.5+.5*Math.sin(46*strata+grain*2.8);
  const talus=sm(.43,.83,radius)*sm(.33,.78,n)*(1-sm(.56,.85,y));
  const snow=sm(d.cold-.15*d.snow,d.cold+.26-.18*d.snow,y+.12*grain)*sm(.29,.77,n)*d.snow;
  const c=shades[0].clone().lerp(shades[1],.24+.39*stripe+.24*grain).lerp(shades[2],talus*.39).lerp(shades[3],snow);
  colors.push(c.r,c.g,c.b);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.computeBoundingBox();geo.computeBoundingSphere();
 geo.userData={kit:'r7-mountain',recipe:d,lod};
 return geo;
}
