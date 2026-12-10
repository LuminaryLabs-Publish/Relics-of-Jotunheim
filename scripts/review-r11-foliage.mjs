import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=process.env.FOLIAGE_REVIEW_URL??'http://127.0.0.1:4197/';
const out='artifacts/r11-foliage';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM??'/usr/bin/chromium',
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1200,height:960}}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/r11-isolated-foliage',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="UTF-8"><body style="margin:0"></body>'}));
 await page.goto(new URL('r11-isolated-foliage',base).toString());
 const result=await page.evaluate(async ()=>{
  const T=await import('/node_modules/.vite/deps/three.js');
  const {foliageGeometry,standTraits,applyFoliagePose}=await import('/src/r11-foliage-kit.js');
  const {thicketMaterial}=await import('/src/thicket-mesh-kit.js');
  const {seededPlacement}=await import('/src/placement-kit.js');
  const scene=new T.Scene();scene.background=new T.Color('#a8babe');
  const lamp=new T.DirectionalLight('#ffede0',2.65);lamp.position.set(4,7,4);
  scene.add(lamp,new T.HemisphereLight('#dae6ec','#454d4e',1.15));
  const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:'#556157'}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.06;scene.add(floor);
  const view=new T.PerspectiveCamera(42,1,.05,50);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const mat=thicketMaterial(),mesh=new T.Mesh(undefined,mat);mesh.matrixAutoUpdate=false;scene.add(mesh);
  const sheet=document.createElement('canvas');document.body.append(sheet);const paint=sheet.getContext('2d');
  function shot(row,tier,angle,raise,w,h,target){
   const t=standTraits(row);mat.color.copy(t.tint);
   mesh.geometry=foliageGeometry(row.kind,row.recipe,tier,t.form);
   const obj=new T.Object3D();mesh.matrix.copy(applyFoliagePose(obj,row,t,row.x,row.z));mesh.matrixWorldNeedsUpdate=true;
   view.aspect=w/h;view.updateProjectionMatrix();
   const tree=row.kind==='tree',horizon=(tree?1.95:.61)*row.scale;
   const d=(tree?7.75:2.65)*(target===undefined?1:target);
   view.position.set(Math.sin(angle)*d,horizon+raise*d,Math.cos(angle)*d);view.lookAt(0,horizon,0);
   renderer.setSize(w,h);renderer.render(scene,view);
   const info=renderer.info.render;
   return {src:renderer.domElement,traits:t,calls:info.calls,triangles:info.triangles};
  }
  const images={},manifest={};
  for(const kind of ['tree','shrub']){
   sheet.width=1200;sheet.height=850;
   const entries=[],rng=seededPlacement(kind==='tree'?9191:6338),candidate=[];
   for(let i=0;i<100;i++){
    const seed=Math.floor(rng()*2147483647),seedRandom=seededPlacement(seed);
    const row={kind,recipe:i,scale:.74+seedRandom()*.49,turn:seedRandom()*6.28,x:seedRandom()*155,z:seedRandom()*155,y:0};
    const tier=i%3,x=i%10*120,y=Math.floor(i/10)*85;
    const rendered=shot(row,tier,.68,.18,120,85,1.05);
    paint.drawImage(rendered.src,x,y);
    entries.push({seed,tier,...row,traits:{...rendered.traits,tint:rendered.traits.tint.getHexString()},renderTriangles:rendered.triangles});
    if(rendered.traits.form===2)candidate.push(row);
   }
   manifest[kind]=entries;
   images[kind+'-100']=sheet.toDataURL('image/jpeg',.91);
   const row=candidate[0];
   sheet.width=1200;sheet.height=720;
   for(let i=0;i<6;i++){
    const r=shot(row,i%3,i%2?.14+Math.PI:.78,i<3?.22:i===5?.70:-.12,400,360);
    paint.drawImage(r.src,i%3*400,Math.floor(i/3)*360);
   }
   images[kind+'-multiview']=sheet.toDataURL('image/jpeg',.94);
   sheet.width=1000;sheet.height=720;
   paint.drawImage(shot(row,0,.63,.14,1000,720,.83).src,0,0);
   images[kind+'-close']=sheet.toDataURL('image/jpeg',.95);
  }
  return {images,manifest};
 });
 assert.deepEqual(errors,[]);
 for(const [name,data] of Object.entries(result.images))fs.writeFileSync(out+'/'+name+'.jpg',Buffer.from(data.split(',')[1],'base64'));
 for(const kind of ['tree','shrub']){assert.equal(result.manifest[kind].length,100);assert.equal(new Set(result.manifest[kind].map(r=>r.seed)).size,100);}
 fs.writeFileSync(out+'/visual-seeds.json',JSON.stringify(result.manifest,null,2));
 console.log('Two 100-seed grids, two angle sheets and two close views generated in WebGL.');
}finally{await browser.close();}
