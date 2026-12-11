import * as T from 'three';
import {makeR7Rock} from './r7-rock-kit.js';
import {makeR7Totem} from './r7-totem-kit.js';
import {makeR7Mountain} from './r7-mountain-kit.js';
import {makeSpruce} from './spruce-kit.js';
import {forestSpruce,shrubGeometry} from './thicket-mesh-kit.js';
import {createGrassBladeGeometry,grassFamilies} from './r14-grass-kit.js';
import {fittedEnemyGeometry} from './r14-fitted-mesh.js';
import {createWorldFields} from './r9-world-fields.js';

const palettes={rock:'#82888d',snow:'#e0e8f1',wood:'#9c795a',stone:'#768181',ice:'#83b6cf',amber:'#edc674',needle:'#355d4d',hide:'#c0a17e',metal:'#b39863',cloth:'#68766f',water:'#4e9ba8',earth:'#7b8a79'};
const subset=Object.keys(grassFamilies);
const forms={
 boulder:[['rock','body',[0,.53,0],[1.24,.86,1.03]]],
 'standing-stone':[['stone','plinth',[0,.22,0],[.73,.52,.62]],['rock','shaft',[0,1.54,0],[.63,2.58,.42]],['amber','inset',[0,1.69,.17],[.11,.81,.135]]],
 'broken-pillar':[['stone','plinth',[0,.23,0],[1.35,.52,1.2]],['rock','fracture',[0,1.12,0],[.78,1.95,.69]]],
 basalt:[['rock','heart',[0,1.04,0],[.8,2.08,.79]],['rock','shoulder',[.82,.64,.03],[.68,1.28,.63]],['rock','heel',[-.68,.45,-.02],[.49,.95,.48]]],
 'ice-spire':[['ice','peak',[0,1.65,0],[.70,1.75,.56]],['ice','spur',[.59,.61,.07],[.37,.66,.33]]],
 'rune-stone':[['stone','plinth',[0,.19,0],[1.27,.48,1.12]],['rock','tablet',[0,.80,0],[.67,1.31,.29]],['amber','slit',[0,.94,.11],[.4,.109,.141]]],
 'stone-arch':[['stone','left',[-.84,1.07,0],[.58,2.13,.83]],['stone','right',[.84,1.07,0],[.58,2.13,.83]],['rock','lintel',[0,2.09,0],[1.87,.70,.69]]],
 'trail-marker':[['wood','post',[0,.47,0],[.18,.99,.22]],['amber','bead',[0,1.04,0],[.13,.15,.13]]],
 'trail-board':[['wood','post',[0,.86,0],[.20,1.76,.19]],['stone','board',[0,1.5,.11],[1.01,.54,.113]],['amber','bead',[0,1.96,0],[.15,.17,.15]]],
 'rune-pedestal':[['stone','plinth',[0,.39,0],[1.29,.91,1.15]],['amber','rune',[0,1.57,0],[.43,.62,.18]]],
 'survey-cairn':[['rock','base',[0,.46,0],[.61,.82,.54]],['stone','collar',[0,.79,0],[.40,.29,.35]],['amber','gem',[0,1.005,0],[.24,.33,.25]]],
 'waystone':[['rock','plinth',[0,.39,0],[1.16,.89,.85]],['rock','shaft',[0,2.07,0],[.68,3.65,.55]],['amber','inset',[0,2.81,.19],[.24,.54,.179]],['amber','lamp',[0,3.82,0],[.31,.41,.26]]],
 'bridge-pier':[['wood','post-a',[-.72,.76,0],[.18,1.57,.22]],['wood','post-b',[.72,.76,0],[.18,1.57,.22]],['wood','crossbar',[0,1.48,.02],[1.85,.20,.27]]],
 'bridge-deck':Array.from({length:7},(_,i)=>['wood','board-'+i,[0,.17,(i-3)*.64],[2.48,.29,.59]]),
 'ford-plank':[['wood','span timber',[0,.15,0],[2.58,.29,.61]],['wood','edge binding',[-.91,.29,.03],[.09,.05,.66]],['wood','edge binding 2',[.91,.29,.03],[.09,.05,.66]]],
 'bridge-rail':[['wood','left upright',[-1.32,.55,0],[.21,1.12,.23]],['wood','right upright',[1.32,.55,0],[.21,1.12,.23]],['wood','hand rail',[0,1.00,0],[2.91,.18,.22]]],
 'training-dummy':[['wood','fixed upright',[0,.93,0],[.24,1.96,.23]],['wood','shoulder beam',[0,1.49,0],[1.25,.18,.21]],
  ['hide','stitched torso',[0,1.55,.02],[.63,.76,.33]],['hide','wrapped head',[0,2.15,.015],[.62,.74,.58]],
  ['metal','training plate',[0,1.57,.17],[.36,.38,.09]],['cloth','hip binding',[0,1.16,.025],[.36,.22,.37]]],
 relic:[['amber','relic core',[0,.42,0],[.45,.62,.42]],['metal','relic halo',[0,.43,0],[.87,.90,.80]]],
 'hunt-trophy':[['amber','trophy core',[0,.45,0],[.48,.62,.46]],['metal','mounted holder',[0,.13,0],[.35,.22,.33]],['amber','seal',[0,.36,.22],[.19,.18,.07]]],
};
const native={
 'hero-spruce':'makeSpruce', pine:'makeSpruce (authored pine family)', 'forest-spruce':'forestSpruce', shrub:'shrubGeometry', rock:'makeR7Rock',
 totem:'makeR7Totem',mountain:'makeR7Mountain',...Object.fromEntries(subset.map(x=>[x,'createGrassBladeGeometry']))
};
const fieldForms={'terrain-patch':'terrain','river-reach':'water'};
export const R16_ENV_FAMILIES=Object.freeze([...Object.keys(native),...Object.keys(forms),...Object.keys(fieldForms)]);
export const R16_ENV_ADAPTERS=Object.freeze({...native,...Object.fromEntries(Object.keys(forms).map(x=>[x,'fitted assembly + R7 rock + R16 seed shape'])),...Object.fromEntries(Object.keys(fieldForms).map(x=>[x,'R9/R14 absolute field sampling']))});

export function r16EnvironmentSeed(index){
 if(!Number.isInteger(index)||index<0||index>=100)throw new RangeError('Environment review index must be 0–99');
 return (5381+Math.imul(index,0xc2b2ae35))>>>0;
}
export function r16PlacedFamilyIndex(seed,x,z){
 return Math.floor(read(seed^Math.imul(Math.round(x*12),0x165667b1)^Math.imul(Math.round(z*12),0x27d4eb2d),4)*100);
}
function read(seed,salt){
 let n=(seed^Math.imul(salt+3,0x9e3779b1))|0;
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
// Preserve exact center/footprint contract: no origin translation, changes
// affect model proportions, local bevel/tilt and aperture, not world positions.
export function formR16EnvironmentGeometry(geometry,seed,{amplitude=.11,anchor=true}={}){
 const p=geometry.getAttribute('position');geometry.computeBoundingBox();
 const box=geometry.boundingBox,ye=box.max.y-box.min.y||1,
  u=read(seed,15)-.5,v=read(seed,19)-.5,w=read(seed,21)-.5;
 const phase=read(seed,41)*Math.PI*2,ys=1+amplitude*(read(seed,27)*2-1);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=(y-box.min.y)/ye,k=anchor?f*f:.69+.31*f;
  const side=1+amplitude*(u+v*Math.sin(f*6+phase))*k;
  p.setXYZ(i,x*side+k*amplitude*w*ye,
   (y-box.min.y)*ys+box.min.y,z*(2-side)-k*amplitude*u*ye);
 }
 p.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return geometry;
}
function normalized(g){
 g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());
 g.translate(-c.x,-c.y,-c.z);g.scale(1/(d.x||1),1/(d.y||1),1/(d.z||1));return g;
}
function material(g,type,seed){
 const color=new T.Color(palettes[type]??palettes.rock);
 color.multiplyScalar(.84+read(seed,31)*.28);
 return new T.MeshStandardMaterial({color:g.hasAttribute('color')?0xffffff:color,
  roughness:type==='ice'?.37:type==='water'?.24:.84,metalness:type==='amber'?.34:0,
  vertexColors:g.hasAttribute('color'),side:['needle','water'].includes(type)?T.DoubleSide:T.FrontSide,
  ...(type==='amber'?{emissive:color,emissiveIntensity:.22}:{})});
}
function fieldGeometry(field,water){
 const n=24,p=[],ind=[],colors=[],cross=water?field.crossing(0,-8)?.mid:null,z0=water?cross?.z??-1050:-1230,x0=cross?.x??0;
 const scale=water?.65:1.7;
 const col=new T.Color(water?palettes.water:palettes.earth),dark=new T.Color('#637278'),light=new T.Color('#acbab8'),wet=[];
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const x=x0+(i-n*.5)*scale,z=z0+(j-n*.5)*scale,s=field.sample(x,z);
  p.push(x-x0,water?s.waterHeight:s.renderedGround??s.groundHeight,z-z0);wet.push(s.wet);
  const c=water?col.clone().lerp(light,.08+.18*s.roadMask):col.clone().lerp(dark,s.biome*.82).lerp(light,Math.min(.72,Math.max(0,s.groundHeight*.07)));
  colors.push(c.r,c.g,c.b);
 }
 const w=n+1;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const a=j*w+i,b=a+1,c=a+w,d=c+1;
  if(!water||wet[a]||wet[b]||wet[c])ind.push(a,c,b);
  if(!water||wet[c]||wet[b]||wet[d])ind.push(c,d,b);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(ind);g.computeVertexNormals();
 return g;
}
function fittedHalo(seed){
 const sections=42,section=7,p=[],i=[];
 for(let n=0;n<sections;n++){
  const a=n/sections*Math.PI*2,rad=.43+.023*Math.cos(3*a+read(seed,82)*6.3)+.013*Math.sin(7*a);
  for(let k=0;k<section;k++){
   const t=k/section*Math.PI*2,r=rad+(.039+.012*read(seed,92))*Math.cos(t);
   p.push(Math.cos(a)*r,Math.sin(a)*r,.039*Math.sin(t)+.023*Math.sin(a*4));
  }
 }
 for(let n=0;n<sections;n++)for(let k=0;k<section;k++){
  const a=n*section+k,b=n*section+(k+1)%section,c=(n+1)%sections*section+k,d=(n+1)%sections*section+(k+1)%section;
  i.push(a,b,c,b,d,c);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(i);g.computeVertexNormals();return g;
}
function componentGeometry(kind,seed,name){
 switch(kind){
  case 'rock':return normalized(makeR7Rock(seed%100,1));
  case 'stone':return normalized(fittedEnemyGeometry('plate','prop.seam').clone());
  case 'wood':return normalized(fittedEnemyGeometry('tube','waypost.stem').clone());
  case 'ice':return normalized(fittedEnemyGeometry('cone','frost.tip').clone());
  case 'hide':return normalized(fittedEnemyGeometry('sphere',name==='wrapped head'?'cranium':'padding').clone());
  case 'metal':return name==='relic halo'?normalized(fittedHalo(seed)):normalized(fittedEnemyGeometry('plate','metal.cladding').clone());
  case 'cloth':return normalized(fittedEnemyGeometry('ring','hip.band').clone());
  default:return normalized(fittedEnemyGeometry('diamond','rune-gem').clone());
 }
}
export function makeR16EnvironmentVariant(family,seed,{lod=1}={}){
 if(!R16_ENV_FAMILIES.includes(family)||!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Unknown environment family or seed');
 const group=new T.Group();group.name=family+':'+seed;group.userData={family,seed,adapter:R16_ENV_ADAPTERS[family]};
 const add=(name,g,type,salt=0)=>{
  const mesh=new T.Mesh(g,material(g,type,seed^salt));
  mesh.name=name;group.add(mesh);return mesh;
 };
 if(family==='hero-spruce'||family==='pine'){
  const p=makeSpruce(seed,{lod,controls:{shape:.57+.42*read(seed,33),roughness:.38+.54*read(seed,49),snow:read(seed,50)*(family==='pine'?.36:1)}}).parts;
  for(const [type,g] of Object.entries(p))if(g)add(type,g,type==='needles'?'needle':type==='bark'?'wood':'snow');
 }else if(family==='forest-spruce'||family==='shrub'){
  add(family,family==='shrub'?shrubGeometry(seed%1019,!!lod):forestSpruce(seed%1019,!!lod),'needle');
 }else if(family==='rock'||family==='totem'||family==='mountain'){
  const options={lod},make=family==='rock'?()=>makeR7Rock(seed%100,lod):family==='totem'?()=>makeR7Totem(seed%100,options):()=>makeR7Mountain(seed%100,options);
  // A deformed authored factory output, not just a palette or pose variant.
  add(family,formR16EnvironmentGeometry(make(),seed,{amplitude:.085}),'rock');
 }else if(subset.includes(family)){
  add(family,formR16EnvironmentGeometry(createGrassBladeGeometry(family,{tier:lod?'far':'near'}),seed,{amplitude:.24}),'needle');
 }else if(fieldForms[family]){
  const water=family==='river-reach';add(family,fieldGeometry(createWorldFields({seed,longPass:5}),water),water?'water':'earth');
 }else{
  for(const [i,[kind,name,pos,size]] of forms[family].entries()){
   const shape=seed^Math.imul(i+6,0x1b873593);
   const mesh=add(name,formR16EnvironmentGeometry(componentGeometry(kind,shape>>>0,name),shape,{anchor:kind!=='amber'}),kind,i);
   const small=kind==='amber'||name.includes('inset');
   mesh.position.fromArray(pos);
   mesh.scale.fromArray(size.map((v,j)=>v*(1+(read(shape,30+j)-.5)*(small?.11:.20))));
   mesh.rotation.y=(read(shape,29)-.5)*(family==='stone-arch'?.15:family==='bridge-deck'?.025:.37);
   mesh.rotation.z=(read(shape,44)-.5)*(family==='stone-arch'?.08:.13);
  }
 }
 group.updateMatrixWorld(true);
 const mateCap=(stem,cap,seat)=>{
  const a=group.getObjectByName(stem),b=group.getObjectByName(cap);
  if(!a||!b)return;
  const P=a.geometry.getAttribute('position');let best=new T.Vector3(0,-Infinity,0),spot=new T.Vector3();
  for(let i=0;i<P.count;i++){spot.fromBufferAttribute(P,i).applyMatrix4(a.matrixWorld);if(spot.y>best.y)best.copy(spot);}
  const box=new T.Box3().setFromObject(b);
  b.position.x=best.x;b.position.z=best.z;
  b.position.y+=best.y-box.min.y-seat;
 };
 if(family==='waystone')mateCap('shaft','lamp',.115);
 if(family==='training-dummy')mateCap('fixed upright','wrapped head',.155);
 group.updateMatrixWorld(true);
 return group;
}
export function disposeR16EnvironmentVariant(g){
 g.traverse(e=>{if(e.isMesh){e.geometry.dispose();e.material.dispose();}});
}
