import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const base=process.env.BASE_URL??'http://127.0.0.1:43079/';
const game=process.env.GAME_URL??base;
const out=process.env.REVIEW_OUT??'artifacts/r14/spruce-cards';
fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const page=await browser.newPage({viewport:{width:768,height:432}}),errors=[],views=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('console',e=>{if(e.type()==='error'&&!/404.*favicon/i.test(e.text())||/gl_invalid|framebuffer incomplete|shader error|spruce cards unavailable/i.test(e.text()))errors.push(e.text());});
const save=(key,data)=>{const png=Buffer.from(data,'base64');fs.writeFileSync(out+'/'+key+'.png',png);return createHash('sha256').update(png).digest('hex');};
try{
 // Visit a real same-origin Vite page to exercise import and atlas upload.
 await page.route(base+'r14-card-probe.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body { margin:0 }</style><body></body>'}));
 await page.goto(base+'r14-card-probe.html',{waitUntil:'commit'});
 const angles=await page.evaluate(async()=>{
  const T=await import('/node_modules/.vite/deps/three.js');
  const cards=await import('/src/r14-spruce-cards.js');
  const pack=await cards.loadSpruceCards(),batch=cards.spruceCardBatch(pack,5);
  const renderer=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:true});
  renderer.setSize(320,260);
  renderer.setClearColor(0,0);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,320/260,.1,120);
  const mesh=new T.Mesh(batch.geometry,batch.material);scene.add(mesh);
  const canvas=Object.assign(document.createElement('canvas'),{width:320,height:260}),ctx=canvas.getContext('2d',{willReadFrequently:true});
  const receipts=[];
  for(const deg of [0,24,45,67,90,135,180,270]){
   const q=deg*Math.PI/180;camera.position.set(7.9*Math.sin(q),2.30,7.9*Math.cos(q));
   camera.lookAt(0,1.98,0);renderer.render(scene,camera);
   ctx.clearRect(0,0,320,260);ctx.drawImage(renderer.domElement,0,0);
   const bytes=ctx.getImageData(0,0,320,260).data;
   let alpha=0,minX=320,maxX=-1,minY=260,maxY=-1;
   for(let i=3;i<bytes.length;i+=4)if(bytes[i]>96){
    const index=(i-3)/4,x=index%320,y=Math.floor(index/320);
    alpha++;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);
   }
   receipts.push({deg,alpha,bounds:[minX,minY,maxX,maxY],draws:renderer.info.render.calls,
      tris:renderer.info.render.triangles,rotation:mesh.rotation.toArray(),data:renderer.domElement.toDataURL('image/png').split(',')[1]});
  }
  renderer.dispose();return receipts;
 });
 for(const {data,...row} of angles){
  assert(row.alpha>700&&row.alpha<5000,JSON.stringify(row));assert.equal(row.tris,4);
  assert.deepEqual(row.rotation.slice(0,3),[0,0,0]);
  const [x,y,u,v]=row.bounds;assert(x>5&&y>5&&u<315&&v<255);
  views.push({...row,digest:save('card-angle-'+row.deg,data)});
 }
 assert(new Set(views.map(r=>r.digest)).size>=5);
 await page.goto(game+'?expedition=0&capture=r14&r11Pass=5',{waitUntil:'commit',timeout:100000});
 await page.waitForFunction(()=>typeof globalThis.r7WorldShot==='function',null,{timeout:125000});
 const assembled=[];
 for(const [name,eye,look] of [
  ['hall-far-trees',[-23,2.15,-20],[24,7.8,2]],
  ['streamed-far-trees',[-15,6.6,-169],[-2,1.75,-157]]
 ]){
  const frame=await page.evaluate(args=>{
   r7WorldShot(args);
   return document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1];
  },{eye,look,time:20});
  const d=JSON.parse(await page.locator('aside[data-render-pass]').getAttribute('data-render-pass'));
  if(name==='hall-far-trees')assert(d.foliage.spruceCards>200);
  else assert(d.world.spruceCards>0,'stream closure must contain cards');
  assembled.push({name,eye,look,digest:save(name,frame),draws:d.draws,triangles:d.triangles,foliage:d.foliage,world:d.world});
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/browser.json',JSON.stringify({pass:true,staticPlanes:true,renderer:'software WebGL',views,assembled,errors},null,2));
 console.log(JSON.stringify({angles:views.map(({deg,alpha})=>[deg,alpha]),assembled:assembled.map(({name,triangles,foliage,world})=>({name,triangles,cards:foliage.spruceCards,streamCards:world.spruceCards}))}));
}finally{console.log('render errors',errors);await browser.close();}
