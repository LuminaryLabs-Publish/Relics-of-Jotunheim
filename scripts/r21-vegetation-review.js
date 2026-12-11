import * as T from 'three';
import * as hero from '../src/spruce-kit.js';
import * as heroBefore from '../artifacts/r21-vegetation/before/spruce-kit.js';
import * as plants from '../src/thicket-mesh-kit.js';
import * as plantsBefore from '../artifacts/r21-vegetation/before/thicket-mesh-kit.js';
import * as grass from '../src/r14-grass-kit.js';
import * as grassBefore from '../artifacts/r21-vegetation/before/r14-grass-kit.js';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(384,288);renderer.outputColorSpace=T.SRGBColorSpace;document.body.append(renderer.domElement);
renderer.setClearColor('#405266',1);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,384/288,.02,60);
scene.add(new T.HemisphereLight(0xd2edff,0x544c50,2.1));
for(const [x,y,z,c,i] of [[3,5,4,0xffe4bc,3.3],[-3,2,-3,0xaccfff,2.0]]){
 const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);
}
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:'#536568',roughness:.90}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.13;scene.add(floor);
const clock={value:0},wind={air:{value:0},time:clock};
let active=null,key='';
function mesh(g,m){return new T.Mesh(g,m);}
globalThis.vegReview=(kind,before=false,angle=.4,seconds=0)=>{
 const next=kind+'/'+before;clock.value=seconds;wind.air.value=.063;
 if(next!==key){
  if(active){active.removeFromParent();active.traverse(x=>{if(x.isMesh){x.geometry.dispose();x.material.dispose();}});}
  active=new T.Group();scene.add(active);key=next;
  const h=before?heroBefore:hero,p=before?plantsBefore:plants,g=before?grassBefore:grass;
  if(kind==='hero'||kind==='wood'||kind==='pbr'){
   const tree=h.makeSpruce(3083,{lod:0});
   for(const [key,part] of Object.entries(tree.parts)){
    if(!part||(kind!=='hero'&&key!=='bark'))continue;
    const m=kind==='wood'?new T.MeshStandardMaterial({vertexColors:true,roughness:.9}):h.spruceMaterial(key,tree,wind);
    active.add(mesh(part,m));
   }
  }else if(kind==='forest')active.add(mesh(p.forestSpruce(1),p.thicketMaterial()));
  else if(kind==='shrub')for(let i=0;i<3;i++){const m=mesh(p.shrubGeometry(i),p.thicketMaterial());m.position.x=(i-1)*1.25;active.add(m);}
  else if(kind==='grass')for(const [i,id] of Object.keys(g.grassFamilies).entries()){
   const m=new T.InstancedMesh(g.createGrassBladeGeometry(id),g.createGrassMaterial(clock),3);
   for(let j=0;j<3;j++){
    const mat=new T.Matrix4().makeRotationY(j*2.33).setPosition((i-1)*.71+.17*Math.sin(j*2.2),0,.24*Math.cos(j*2.2));
    m.setMatrixAt(j,mat);
   }active.add(m);
  }
 }
 const [target,d,y]=kind==='wood'?[.92,1.95,.75]:kind==='pbr'?[.75,1.12,.49]:kind==='shrub'?[.50,4.7,1.20]:kind==='grass'?[.25,2.7,.64]:[1.80,7.25,3.1];
 camera.position.set(Math.sin(angle)*d,y,-Math.cos(angle)*d);camera.lookAt(0,target,0);
 renderer.render(scene,camera);renderer.getContext().finish();
 return renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1];
};
