import * as T from 'three';
import {ANATOMY} from '../src/animation/anatomical-surface.js';
import {createArticulatedFighter} from '../src/animation/articulated-fighter.js';
import {describeR16Player} from '../src/animation/r16-player-variant.js';
const bank=Array.from({length:100},(_,i)=>describeR16Player(1000+i));
const min=(key)=>[...bank].sort((a,b)=>a[key]-b[key])[0].key;
const max=(key)=>[...bank].sort((a,b)=>b[key]-a[key])[0].key;
const seeds=[null,...[...new Set([min('height'),max('height'),max('shoulderScale'),min('shoulderScale'),max('legLength'),max('torsoLength')])].slice(0,5)];
const scene=new T.Scene();scene.background=new T.Color('#243044');
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});const reel=new URL(location.href).searchParams.get('reel')==='1';renderer.setSize(reel?480:920,reel?235:450,false);
document.querySelector('main').append(renderer.domElement);
renderer.outputColorSpace=T.SRGBColorSpace;
const camera=new T.PerspectiveCamera(39,920/450,.05,50);
scene.add(new T.HemisphereLight(0xe8f6ff,0x464755,2.25));
for(const [col,power,x,y,z] of [[0xffeaca,2.4,-3,6,-4],[0x9ec4ff,1.45,3,3,3]]){
 const light=new T.DirectionalLight(col,power);light.position.set(x,y,z);scene.add(light);
}
const floor=new T.Mesh(new T.PlaneGeometry(22,14),new T.MeshStandardMaterial({color:0x3a4655,roughness:.93}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.012;scene.add(floor);
const rigs=seeds.map((seed,i)=>{
 const unit=createArticulatedFighter({seed});unit.scene.position.x=(i-(seeds.length-1)/2)*1.08;
 scene.add(unit.scene);return unit;
});
document.querySelector('output').textContent=seeds.map(s=>s??'unseeded').join(' · ');
let single=null,reviewSeed=null;
function draw(angle=0,action='idle'){
 camera.position.set(0,1.67,single?-4.3:-5.25);camera.lookAt(0,1.08,0);
 const units=single?[single]:rigs;
 for(const rig of rigs)rig.scene.visible=!single;
 for(let i=0;i<units.length;i++){
  const unit=units[i];unit.reset();unit.scene.rotation.y=angle;
  if(action!=='idle')for(let frame=0;frame<17;frame++)unit.update({dt:1/60,state:{x:0,y:0,z:0,vx:0,vz:-3.1,heading:angle,grounded:true},action});
 }
 renderer.render(scene,camera);renderer.getContext().finish();
 return {image:renderer.domElement.toDataURL('image/png'),renderCalls:renderer.info.render.calls,
  triangles:renderer.info.render.triangles,models:units.map((p,i)=>({seed:single?reviewSeed:seeds[i],height:p.playerVariant?.height??ANATOMY.height,
   legLength:p.playerVariant?.legLength??ANATOMY.upperLeg+ANATOMY.lowerLeg,joints:p.jointCount}))};
}
const input=document.getElementById('playerSeed');
const choose=()=>{
 if(!input.reportValidity())return;
 const seed=Number(input.value);if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)return;
 if(single){scene.remove(single.scene);single.scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});single.skeleton.dispose();}
 reviewSeed=seed;single=createArticulatedFighter({seed});scene.add(single.scene);
 document.querySelector('output').textContent=seed?'Model seed '+seed:'Original player';
 const u=new URL('../',location.href);u.searchParams.set('expedition','0');if(seed)u.searchParams.set('modelSeed',seed);
 document.getElementById('playPlayer').href=u.href;draw(.2);
};
document.getElementById('buildPlayer').onclick=choose;
document.getElementById('comparePlayer').onclick=()=>{if(single){scene.remove(single.scene);single.scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();}});single.skeleton.dispose();single=null;}
 document.querySelector('output').textContent=seeds.map(s=>s??'unseeded').join(' · ');draw();};
input.onkeydown=e=>{if(e.key==='Enter')choose();};
globalThis.r16PlayerShot=draw;draw();
