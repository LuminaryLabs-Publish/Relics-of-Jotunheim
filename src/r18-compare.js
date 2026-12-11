import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const mirror=(id,name)=>{
 const box=document.getElementById(id),scene=new T.Scene();scene.background=new T.Color('#263844');
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.toneMapping=T.ACESFilmicToneMapping;r.outputColorSpace=T.SRGBColorSpace;r.toneMappingExposure=1.15;
 box.append(r.domElement);
 const camera=new T.PerspectiveCamera(34,1,.02,100);
 scene.add(new T.HemisphereLight(0xe7f0ff,0x51493d,1.8));
 for(const [col,f,x,y,z] of [[0xffe0bd,2.6,-3,5,-4],[0xa9d4ef,1.6,4,3,3]]){const l=new T.DirectionalLight(col,f);l.position.set(x,y,z);scene.add(l);}
 const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.MeshStandardMaterial({color:'#535d66',roughness:.88}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.014;scene.add(floor);
 return {r,camera,box,scene,name};
};
const planes=[mirror('blender','Blender'),mirror('nexus','Nexus Authoring')];let angle=.33,time=0,clipName='KneeCheck';
for(const [i,path] of ['blender','nexus'].entries()){
 const p=planes[i],g=await new GLTFLoader().loadAsync('./r18/'+path+'.glb');
 p.g=g;p.scene.add(g.scene);p.m=new T.AnimationMixer(g.scene);const clip=g.animations.find(c=>c.name.endsWith(clipName));p.action=p.m.clipAction(clip??g.animations[0]);p.action.play();
}
const fit=new T.Box3().setFromObject(planes[0].g.scene),fitHeight=fit.max.y-fit.min.y;
function redraw(){
 for(const p of planes){const {clientWidth:w,clientHeight:h}=p.box;p.r.setSize(w,h,false);p.camera.aspect=w/h;p.camera.updateProjectionMatrix();
  p.camera.position.set(Math.sin(angle)*fitHeight*2.03,fitHeight*.62,-Math.cos(angle)*fitHeight*2.03);p.camera.lookAt(0,fitHeight*.49,0);
  p.m.setTime(time);p.scene.updateMatrixWorld(true);p.r.render(p.scene,p.camera);p.r.getContext().finish();
 }
 document.getElementById('status').textContent=clipName+' · '+time.toFixed(2)+' s';
}
function inspect(p){
 const v=new T.Vector3(),n=[],arr=[],position=new T.Vector3(),box=new T.Box3();
 let triangles=0;
 p.g.scene.traverse(o=>{
  if(o.isBone){o.getWorldPosition(position);n.push([o.name,position.toArray()]);}
  if(!o.isSkinnedMesh)return;const attr=o.geometry.getAttribute('position'),skin=o.geometry.getAttribute('skinWeight');
  triangles+=(o.geometry.index?.count??attr.count)/3;
  for(let i=0;i<attr.count;i++){
   o.getVertexPosition(i,v);o.localToWorld(v);box.expandByPoint(v);
   arr.push(v.x,v.y,v.z,skin.getX(i)+skin.getY(i)+skin.getZ(i)+skin.getW(i));
  }
 });
 return {name:p.name,triangles,box:[...box.min.toArray(),...box.max.toArray()],verts:arr,bones:n,clip:p.g.animations.map(x=>[x.name,x.duration])};
}
for(const e of document.querySelectorAll('[data-u]'))e.onclick=()=>{time=+e.dataset.u;redraw();};
document.getElementById('turn').onclick=()=>{angle+=.76;redraw();};
new ResizeObserver(redraw).observe(planes[0].box);
function useClip(name){
 for(const p of planes)if(!p.g.animations.some(c=>c.name.endsWith(name)))return false;
 for(const p of planes){
  p.m.stopAllAction();p.action=p.m.clipAction(p.g.animations.find(c=>c.name.endsWith(name)));p.action.reset().play();
 }
 clipName=name;return true;
}
const select=document.createElement('select');select.setAttribute('aria-label','Authored clip');
 for(const c of planes[0].g.animations){const name=c.name.split('/').at(-1);select.add(new Option(name,name,name==='KneeCheck',name==='KneeCheck'));}
 select.onchange=()=>{if(useClip(select.value)){time=.38;redraw();}};
 document.getElementById('status').before(select);
 window.r18Shot=(u=0,angleShift=.33,name='KneeCheck')=>{
  if(name!==clipName&&!useClip(name))throw Error('Missing shared clip: '+name);
  select.value=name;time=u;angle=angleShift;redraw();return planes.map(inspect);
 };
redraw();
