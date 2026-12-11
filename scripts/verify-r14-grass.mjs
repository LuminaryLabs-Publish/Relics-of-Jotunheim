import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out=process.env.REVIEW_OUT??'artifacts/r14-grass';const base=process.env.BASE_URL??'http://127.0.0.1:43234/';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await browser.newPage({viewport:{width:640,height:380}}),errors=[];
p.on('pageerror',x=>errors.push(String(x)));p.on('console',x=>{if(x.type()==='error'&&!x.text().includes('404'))errors.push(x.text());});
try{
 await p.route('**/r14-grass-pixel-fixture',r=>r.fulfill({body:'<!doctype html><style>body{margin:0;background:#829d9e}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/":"/node_modules/three/"}}</script>' ,contentType:'text/html'}));
 await p.goto(base+'r14-grass-pixel-fixture');
 await p.evaluate(async()=>{
  const [T,K,S]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/r14-grass-kit.js'),import('/src/expedition-surface.js')]);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,380);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  document.body.append(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color('#829d9e');
  const baselineGround=new T.MeshStandardMaterial({color:'#65664e',roughness:.95});
  const canvas=Object.assign(document.createElement('canvas'),{width:32,height:32});
  const brush=canvas.getContext('2d');brush.fillStyle='#000';brush.fillRect(0,0,32,32);brush.fillStyle='#aab';brush.fillRect(20,0,4,32);
  const ground=S.surfaceMaterial({kind:'ground',color:'#65664e',trail:new T.CanvasTexture(canvas),lim:9});
  const horizon=new T.Mesh(new T.PlaneGeometry(18,18),baselineGround);
  horizon.rotation.x=-Math.PI/2;horizon.position.y=-.006;scene.add(horizon);
  const fill=new T.HemisphereLight('#d1e7ff','#463f2b',2);scene.add(fill);
  const sun=new T.DirectionalLight('#ffe9b7',2.25);sun.position.set(-2,3,4);scene.add(sun);
  const camera=new T.PerspectiveCamera(37,640/380,.03,24);
  const groups=[],matrix=new T.Matrix4(),clock={value:.3};
  const materials=[1,2,3,4,5].map(stage=>K.createGrassMaterial(clock,{stage}));
  for(const [i,type] of Object.keys(K.grassFamilies).entries()){
   const geometry=K.createGrassBladeGeometry(type),mesh=new T.InstancedMesh(geometry,materials.at(-1),3);
   for(let j=0;j<3;j++){
    const o=new T.Object3D();o.position.set((i-1)*.63+(j-1)*.095,0,(j-1)*.123);o.rotation.y=(j-1)*1.17+i*.4;
    o.scale.setScalar(1-.11*j);o.updateMatrix();mesh.setMatrixAt(j,matrix.copy(o.matrix));
   }
   scene.add(mesh);groups.push(mesh);
  }
  window.grassShot=({stage=5,time=.3,far=false}={})=>{
   for(const m of groups)m.material=materials[stage-1];
   horizon.material=stage===5?ground:baselineGround;
   clock.value=time;
   camera.position.set(far?.9:.69,far?1.95:.68,far?6.4:2.33);
   camera.lookAt(0,.27,0);renderer.render(scene,camera);
   return renderer.domElement.toDataURL('image/png').split(',')[1];
  };
 });
 const rows=[];
 for(const [name,opts] of [['folded-shapes',{stage:1}],['grain-and-midribs',{stage:2}],['seeded-wear',{stage:3}],['mip-stable-distance',{stage:4,far:true}],['final-grass-close',{stage:5}],['final-grass-wind',{stage:5,time:2.2}]]){
  const b=Buffer.from(await p.evaluate(o=>grassShot(o),opts),'base64');
  await fs.writeFile(out+'/'+name+'.png',b);rows.push({name,hash:createHash('sha256').update(b).digest('hex')});
 }
 console.log(errors);
 assert.ok(new Set(rows.map(x=>x.hash)).size===rows.length);
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/grass-browser.json',JSON.stringify({pass:true,renderer:'Chromium software WebGL',rows,errors},null,2));
 console.log('R14 grass texture, 3 families, stage comparisons, and gust rendered',rows.length);
}finally{await browser.close();}
