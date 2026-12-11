import * as T from 'three';
import {makeR7Mountain,mountainRecipe} from '../src/r7-mountain-kit.js';
import {createTerrainKit,terrainPasses,profileAt} from '../src/r9-terrain-kit.js';
import {hillFinish,applyHillColor} from '../src/r21-hill-finish.js';
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setClearColor('#253b49');r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.11;document.body.append(r.domElement);
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
const scene=new T.Scene();scene.add(new T.HemisphereLight(0xcde4ef,0x66736b,2.05));
for(const [c,p,x,y,z] of [[0xffe0b1,3.14,-3,3,2],[0xafd5eb,1.55,3,2,-3]]){
 const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
}
const colors={stone:new T.Color('#6e7069'),moss:new T.Color('#535945'),frost:new T.Color('#bec9c7')};
function hill(seed,pass,segments=49){
 const field=createTerrainKit(seed,profileAt(terrainPasses,10)),geo=new T.PlaneGeometry(3.24,3.24,segments,segments);
 geo.rotateX(-Math.PI/2);const p=geo.attributes.position,c=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)*32+172,z=p.getZ(i)*32-223,y=field.raw(x,z),e=.14;
  const dx=(field.raw(x+e,z)-field.raw(x-e,z))/(e*2),dz=(field.raw(x,z+e)-field.raw(x,z-e))/(e*2);
  const base=new T.Color('#5e6856').lerp(new T.Color('#a2aca5'),Math.max(.06,Math.min(.62,y*.064)));
  p.setY(i,(y-4.0)*.081);
  if(pass)applyHillColor(base,colors,hillFinish(seed,x,z,{height:y,dx,dz},pass));
  c.push(...base);
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals();
 return geo;
}
const stage=new T.Mesh(new T.PlaneGeometry(28,28),new T.MeshStandardMaterial({color:'#4b5047',roughness:1}));
stage.position.set(0,-.018,0);stage.rotation.x=-Math.PI/2;scene.add(stage);
let m=null,last='';
globalThis.reviewLandform=({kind='mountain',index=3,pass=3,angle=.61,up=.46,width=820,height=540,controls,grid=false,lod=0,edge="original",ground=false}={})=>{
 const key=JSON.stringify([kind,index,pass,grid,controls,lod,edge]);
 if(last!==key){
  if(m){m.geometry.dispose();scene.remove(m);}
  const g=kind==='mountain'?makeR7Mountain(index,{lod,controls,landformPass:pass,landformEdge:edge}):hill((90121+index*19349663)>>>0,pass,grid?16:49);
  m=new T.Mesh(g,mat);scene.add(m);last=key;
 }
 stage.visible=ground;
 const camera=new T.PerspectiveCamera(kind==='mountain'?34:38,width/height,.01,30);
 const dist=kind==='mountain'?3.1:5.65,delta=kind==='mountain'?.28:.15;
 camera.position.set(Math.sin(angle)*dist*Math.cos(up),Math.sin(up)*dist+delta,Math.cos(angle)*dist*Math.cos(up));
 camera.lookAt(0,delta,0);r.setSize(width,height,false);r.render(scene,camera);
 return r.domElement.toDataURL('image/png');
};
