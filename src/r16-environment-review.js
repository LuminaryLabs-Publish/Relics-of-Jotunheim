import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {R16_ENV_FAMILIES,makeR16EnvironmentVariant,disposeR16EnvironmentVariant,r16EnvironmentSeed} from './r16-environment-variants.js';

const shelf=document.querySelector('#stage'),receipt=document.querySelector('#receipt'),family=document.querySelector('#family'),input=document.querySelector('#seed'),rawInput=document.querySelector('#rawSeed');
const selectedRaw=()=>{const n=Number(rawInput.value);return rawInput.value!==''&&Number.isSafeInteger(n)&&n>=0&&n<=0xffffffff?n:null;};
for(const value of R16_ENV_FAMILIES)family.add(new Option(value,value));
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setClearColor(0x263739);
shelf.append(renderer.domElement);const scene=new T.Scene(),grid=new T.Group();scene.add(grid);
scene.add(new T.HemisphereLight(0xe3f4ef,0x596070,2.1));
const key=new T.DirectionalLight(0xffe4b5,2.0);key.position.set(-3,8,6);scene.add(key);
const fill=new T.DirectionalLight(0x92cceb,1.5);fill.position.set(6,4,-4);scene.add(fill);
const cam=new T.OrthographicCamera(-4,4,3.5,-3.5,.02,70);
let nine=false,angle=.43,cells=[];
function redraw(){
 const {clientWidth:w,clientHeight:h}=shelf;
 renderer.setSize(w,h,false);renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.clear();
 cam.position.set(Math.sin(angle)*15,6.6,Math.cos(angle)*15);cam.lookAt(0,1.5,0);
 const n=nine?3:1,s=2.3;
 renderer.setScissorTest(true);
 for(const [i,current] of cells.entries()){
  for(const q of cells)q.visible=q===current;
  const col=i%n,row=Math.floor(i/n),left=Math.floor(col*w/n),right=Math.floor((col+1)*w/n),top=Math.floor((n-row)*h/n),bottom=Math.floor((n-1-row)*h/n);
  const ww=right-left,hh=top-bottom,aspect=ww/hh,extent=s/Math.min(1,aspect);
  cam.left=-extent*aspect;cam.right=extent*aspect;cam.top=extent;cam.bottom=-extent;cam.updateProjectionMatrix();
  renderer.setViewport(left,bottom,ww,hh);renderer.setScissor(left,bottom,ww,hh);renderer.render(scene,cam);
 }
 renderer.setScissorTest(false);
 for(const q of cells)q.visible=true;
}
function show(){
 const n=Math.min(99,Math.max(0,Math.round(Number(input.value)||0)));input.value=String(n);
 for(const c of cells)disposeR16EnvironmentVariant(c);
 grid.clear();cells=[];
 const raw=selectedRaw(),samples=nine?Array.from({length:9},(_,i)=>raw===null?(n+i*11)%100:(raw+Math.imul(i,0x91e10da5))>>>0):[raw??n];
 let faces=0;const familyId=family.value;
 for(const [i,s] of samples.entries()){
  const group=makeR16EnvironmentVariant(familyId,raw===null?r16EnvironmentSeed(s):s);
  for(const m of group.children)faces+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
  const b=new T.Box3().setFromObject(group),d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),f=3.38/(Math.max(d.x,d.y,d.z)||1);
  group.scale.setScalar(f);
  // Each model keeps its own origin; the shelf's independent presentation wrapper centers the swatch.
  group.position.set(-c.x*f,-b.min.y*f,-c.z*f);
  grid.add(group);cells.push(group);
 }
 receipt.textContent=familyId+' · '+(raw===null?'seed indices ':'uint32 seeds ')+samples.join(', ')+' · '+Math.round(faces).toLocaleString()+' submitted triangles · '+cells[0].userData.adapter;
 receipt.dataset.family=familyId;receipt.dataset.seedMode=raw===null?'index':'uint32';receipt.dataset.seeds=samples.join(',');receipt.dataset.triangles=String(faces);redraw();
}
input.addEventListener('change',show);rawInput.addEventListener('change',show);family.addEventListener('change',show);
document.querySelector('#nine').onclick=e=>{nine=!nine;e.currentTarget.textContent=nine?'Single swatch':'Compare 9';show();};
document.querySelector('#turn').onclick=()=>{angle+=Math.PI/4;redraw();};
document.querySelector('#export').onclick=async e=>{
 const button=e.currentTarget;button.disabled=true;
 const selected=family.value,index=Number(input.value),seed=selectedRaw()??r16EnvironmentSeed(index),g=makeR16EnvironmentVariant(selected,seed);
 try{
  const bytes=await new GLTFExporter().parseAsync(g,{binary:true,onlyVisible:true});
  const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'})),save=document.createElement('a');
  save.href=url;save.download=selected+'-r16-'+seed+'.glb';document.body.append(save);save.click();save.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  receipt.textContent='Exported '+save.download+' · model origin and scales preserved';
 }catch(error){receipt.textContent='Export failed: '+error.message;}
 finally{disposeR16EnvironmentVariant(g);button.disabled=false;}
};
new ResizeObserver(redraw).observe(shelf);show();

if(new URL(location.href).searchParams.get('capture')==='1'){let key;globalThis.r16WorldShot=({id,seed=42,yaw=.43})=>{const k=id+'|'+seed;if(k!==key){family.value=id;rawInput.value=String(seed);nine=false;show();key=k;}angle=yaw;redraw();renderer.getContext().finish();return renderer.domElement.toDataURL('image/jpeg',.92);};}
