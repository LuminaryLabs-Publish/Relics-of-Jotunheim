import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Bevel-section timber/extrusion kit: no primitive replacement placeholders.
// Compiles panel, trim, snow and lit glass to one draw apiece per structure.
function stock(a,b,width,depth,bevel=.03){
 const A=new T.Vector3(...a),B=new T.Vector3(...b),run=B.clone().sub(A).normalize();
 const toward=new T.Vector3(0,0,1);if(Math.abs(toward.dot(run))>.93)toward.set(0,1,0);
 const cross=toward.clone().cross(run).normalize(),up=run.clone().cross(cross).normalize();
 const w=width/2,d=depth/2,f=Math.min(bevel,w*.7,d*.7);
 const ring=[[-w+f,-d],[w-f,-d],[w,-d+f],[w,d-f],[w-f,d],[-w+f,d],[-w,d-f],[-w,-d+f]];
 const verts=[A,B].flatMap(p=>ring.flatMap(([x,z])=>p.clone().addScaledVector(cross,x).addScaledVector(up,z).toArray()));
 const ids=[];for(let i=0;i<8;i++){const j=(i+1)%8;ids.push(i,j,j+8,i,j+8,i+8);}
 for(let i=1;i<7;i++)ids.push(0,i+1,i,8,8+i,9+i);
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ids);
 const out=g.toNonIndexed();g.dispose();out.computeVertexNormals();return out;
}
export function createStructureKit(spec){
 const {w,d,wall,rise,seed}=spec,group=new T.Group();group.name=spec.id;
 const wood=new T.Color(spec.color),batches={};
 const add=(key,a,b,w,d,color)=>{
  const g=stock(a,b,w,d),n=g.getAttribute('position').count,raw=new Float32Array(n*3);
  const variation=.84+.28*(.5+.5*Math.sin(seed+(batches[key]?.length??0)*42.02));
  for(let i=0;i<n;i++)raw.set(color.clone().multiplyScalar(key==='snow'?1:variation).toArray(),i*3);
  g.setAttribute('color',new T.BufferAttribute(raw,3));(batches[key]??=[]).push(g);
 };
 const trim=new T.Color('#513928'),snow=new T.Color('#b9d3d8'),stone=new T.Color('#67777a'),glass=new T.Color('#ffc779');
 const beam=(a,b,width=.20,depth=width)=>add('trim',a,b,width,depth,trim);
 const e=w*.5,half=d*.5,ground=.13,top=ground+wall,ridge=top+rise;
 for(const x of [-e,e])for(const z of [-half,half]){
  add('stone',[x,-.85,z],[x,ground+.18,z],.34,.44,stone);
  beam([x,ground,z],[x,top+.16,z],.24,.24);
 }
 if(spec.kind==='cabin'){
  for(const x of [-e,e]){
   for(let i=0;i<11;i++){const y=ground+(i+.5)*wall/11;add('boards',[x,y,-half],[x,y,half],.16,wall/11*.96,wood);}
  }
  for(let i=0;i<11;i++){
   const y=ground+(i+.5)*wall/11;
   add('boards',[-e,y,-half],[e,y,-half],wall/11*.96,.16,wood);
   for(const [a,b] of i<9?[[-e,-.52],[.52,e]]:[[-e,e]])
    add('boards',[a,y,half],[b,y,half],wall/11*.96,.16,wood);
  }
  for(const z of [-half,half])for(let i=0;i<5;i++){
   const x=e*(1-(i+.5)/5),y=top+(i+.5)*rise/5;
   add('boards',[-x,y,z],[x,y,z],rise/5*.98,.14,wood);
  }
  // Handed tongue-and-groove door and warm glazing, fitted to the façade.
  for(let i=0;i<5;i++){const x=(i-2)*.194;add('trim',[x,ground+.02,half+.024],[x,ground+wall*.83,half+.024],.184,.13,trim);}
  for(const x of [-.57,.57])beam([x,ground,half+.12],[x,ground+wall*.86,half+.12],.14,.17);
  beam([-.65,ground+wall*.86,half+.12],[.65,ground+wall*.86,half+.12],.16,.18);
  for(const x of [-1.44,1.44]){
   const z=half+.11;add('glass',[x,.99,z],[x,1.55,z],.55,.07,glass);
   for(const a of [x-.32,x+.32,x])beam([a,.94,z+.04],[a,1.61,z+.04],.075,.08);
   for(const y of [.94,1.26,1.61])beam([x-.36,y,z+.055],[x+.36,y,z+.055],.071,.079);
  }
 }else{
  for(const side of [-1,1]){
   beam([side*e,top+.01,-half],[side*e,top+.01,half],.24);
   beam([side*(e-.7),top,half],[side*e,top-.63,half],.14);
  }
  for(let i=0;i<7;i++){const z=-.82+i*.235;add('boards',[-.92,.82,z],[.63,.82,z],.096,.235,wood);}
  for(const x of [-.78,.47])for(const z of [-.78,.47])beam([x,.03,z],[x,.78,z],.13);
 }
 for(const side of [-1,1])for(let i=0;i<13;i++){
  const z=-half-.30+i*(d+.60)/12;
  add('roof',[0,ridge+.02,z],[side*(e+.29),top-.055,z],.118,(d+.60)/12*1.055,trim);
  if(i%7!==5){const reach=.66+.23*Math.abs(Math.sin(seed+i*5.4));
   add('snow',[0,ridge+.108,z],[side*(e+.27)*reach,ridge+.108-(rise+.072)*reach,z],.055,(d+.6)/12*.997,snow);}
 }
 beam([0,ridge+.09,-half-.37],[0,ridge+.09,half+.37],.16,.22);
 for(const [key,geos] of Object.entries(batches)){
  const g=mergeGeometries(geos);geos.forEach(x=>x.dispose());
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:key==='glass'?.31:.92,
   side:T.FrontSide,emissive:key==='glass'?0xe38236:0,emissiveIntensity:key==='glass'?.61:0}));
  mesh.name=spec.id+' · '+key;mesh.castShadow=key!=='glass';mesh.receiveShadow=true;group.add(mesh);
 }
 return group;
}
export function buildingContact(sites,position,velocity,previous){
 let p=position,v=velocity;
 for(const b of sites){
  if(b.kind!=='cabin')continue;
  const x=b.w*.5+.27,z=b.d*.5+.27;
  if(Math.abs(p.x-b.x)>=x||Math.abs(p.z-b.z)>=z)continue;
  p={...p};v={...v};
  if(Math.abs(previous.x-b.x)>=x){p.x=b.x+Math.sign(previous.x-b.x)*(x+.001);v.x=0;}
  else {p.z=b.z+Math.sign(previous.z-b.z||p.z-b.z||1)*(z+.001);v.z=0;}
 }
 return {position:p,velocity:v};
}
