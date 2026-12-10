import { createServer } from 'vite';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const out='artifacts/r7-totem', server=await createServer({configFile:false,server:{host:'127.0.0.1',port:4196,strictPort:true}});
await server.listen();
let browser;
try{
 const addr=server.httpServer.address();
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
 const page=await browser.newPage({viewport:{width:900,height:680}});
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 page.on('console',msg=>{if(msg.type()==='error'&&/WebGL|shader|THREE/i.test(msg.text()))errors.push(msg.text());});
 await page.goto('http://127.0.0.1:'+addr.port+'/package.json');
 const result=await page.evaluate(async()=>{
  const kit=await import('/src/r7-totem-kit.js');
  const THREE=await import('/node_modules/three/build/three.module.js');
  const scene=new THREE.Scene(),renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  scene.background=new THREE.Color('#182731');
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const hemi=new THREE.HemisphereLight('#d7eefe','#998885',2.6);
  const key=new THREE.DirectionalLight('#ffe2b8',3.5),rim=new THREE.DirectionalLight('#c5defe',1.4);
  key.position.set(3.4,4.7,2.2);rim.position.set(-3.3,2,-2.6);scene.add(hemi,key,rim);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(40,40),new THREE.MeshStandardMaterial({color:'#4b5960',roughness:.95}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.002;scene.add(floor);
  const stone=kit.makeR7TotemMaterial(),clay=new THREE.MeshStandardMaterial({color:'#d3b59e',roughness:.83});
  const camera=new THREE.PerspectiveCamera(38,1,.05,50);
  const render=(i,angle,w,h,look=.9,radius=4.9,elev=2.6,mode='stone')=>{
   renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
   camera.position.set(Math.cos(angle)*radius,elev,Math.sin(angle)*radius).multiplyScalar(1);
   camera.lookAt(0,look,0);
   const g=kit.makeR7Totem(i);
   const m=new THREE.Mesh(g,mode==='clay'?clay:stone);scene.add(m);
   renderer.render(scene,camera);scene.remove(m);g.dispose();
   return {canvas:renderer.domElement,data:g.userData};
  };
  const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=1600;
  const ctx=sheet.getContext('2d'),dimensions=150;
  ctx.fillStyle='#182731';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#f2f6f7';ctx.font='700 25px system-ui';ctx.fillText('Jotunheim · 100 carved totems',18,34);
  ctx.fillStyle='#c0d3da';ctx.font='15px system-ui';ctx.fillText('Five silhouettes × five cut patterns × four stone finishes · paired rows share a silhouette',18,59);
  const rows=[],tileHashes=new Set();
  for(let i=0;i<100;i++){
   const x=(i%10)*dimensions,y=79+Math.floor(i/10)*151;
   const r=render(i,.16,148,130,1.35,4.8,2.03);
   ctx.drawImage(r.canvas,x+1,y);
   let h=2166136261;
   for(const b of ctx.getImageData(x+11,y+8,129,116).data)h=Math.imul(h^b,16777619);
   tileHashes.add(h);
   ctx.fillStyle='#2d434d';ctx.fillRect(x+1,y+130,148,20);ctx.fillStyle='#eef5f2';ctx.font='12px system-ui';
   ctx.fillText(String(i).padStart(2,'0')+'    '+r.data.silhouette,x+7,y+145);
   rows.push(r.data);
  }
  const joined=document.createElement('canvas');joined.width=1200;joined.height=830;
  const pane=joined.getContext('2d');pane.fillStyle='#182731';pane.fillRect(0,0,1200,830);
  pane.font='700 24px system-ui';pane.fillStyle='#edf4f1';pane.fillText('Totem 96 · modeled details from multiple angles',18,32);
  const views=[['hero',.16,1.36,4.85,2.3,'stone'],['back',Math.PI+.14,1.38,4.85,2.3,'stone'],['side',1.57,1.37,4.85,2.2,'stone'],['raking clay',.11,1.43,2.8,1.6,'clay'],['engraving close',.055,1.48,2.1,1.65,'stone'],['split crown',.78,2.05,2.3,3.08,'stone']];
  for(const [i,[name,angle,look,radius,elev,mode]] of views.entries()){
   const x=i%3*400,y=48+Math.floor(i/3)*389;
   pane.drawImage(render(96,angle,398,360,look,radius,elev,mode).canvas,x+1,y);
   pane.fillStyle='#edf4f1';pane.font='16px system-ui';pane.fillText(name,x+12,y+382);
  }
  renderer.dispose();
  return {grid:sheet.toDataURL(),multiview:joined.toDataURL(),tileHashes:tileHashes.size,rows};
 });
 assert.deepEqual(errors,[]);
 assert.equal(result.tileHashes,100);
 fs.mkdirSync(out,{recursive:true});
 for(const key of ['grid','multiview'])fs.writeFileSync(out+'/'+key+'.png',Buffer.from(result[key].split(',')[1],'base64'));
 const hash=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
 fs.writeFileSync(out+'/browser.json',JSON.stringify({rendered:result.rows.length,distinctRenderedTiles:result.tileHashes,views:6,errors,files:['grid.png','multiview.png'].map(file=>({file,sha256:hash(out+'/'+file)})),variants:result.rows},null,2)+'\n');
 console.log('100 distinct WebGL renders and six close/alternate totem views, no shader errors');
} finally{
 await browser?.close();await server.close();
}
