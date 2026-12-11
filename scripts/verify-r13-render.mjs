import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out=process.env.REVIEW_OUT??'artifacts/r13-render';
const url=process.env.BASE_URL??'http://127.0.0.1:43232/';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const page=await browser.newPage({viewport:{width:432,height:300}}),errors=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text());});
const hash=b=>createHash('sha256').update(b).digest('hex');
try{
 await page.route('**/r13-pixel-fixture',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
 <style>body{margin:0;}#hud{background:#101b21;color:#fff;padding:6px;position:absolute;top:4px;left:4px;z-index:1;font:14px/19px Arial,sans-serif}</style>
 <div id="hud">R13 UI · original text pixels</div>`}));
 await page.goto(url+'r13-pixel-fixture');
 await page.evaluate(async()=>{
  const [T,{createR13FrameRenderer}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/r13-render.js')]);
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(432,300);document.body.append(renderer.domElement);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.7,-.7,.1,10);
  camera.position.z=3;
  scene.background=new T.Color('#162536');
  function solid(shape, color, x, y) {
   const m=new T.Mesh(shape,new T.MeshBasicMaterial({color}));m.position.set(x,y,0);
   scene.add(m);return m;
  }
  const edge=solid(new T.PlaneGeometry(1.33,.72),'#e6eddc',.17,.05);edge.rotation.z=.24;
  solid(new T.PlaneGeometry(.38,.25),'#606060',-.64,-.44);
  const frames={
   off:createR13FrameRenderer(T,renderer,{mode:'off'}),
   low:createR13FrameRenderer(T,renderer,{tier:'low'}),
   balanced:createR13FrameRenderer(T,renderer,{tier:'balanced'}),
   high:createR13FrameRenderer(T,renderer,{tier:'high'}),
  };
  const gl=renderer.getContext(), data=new Uint8Array(432*300*4);
  window.runR13Fixture=({quality,tone})=>{
   renderer.toneMapping=tone==='aces'?T.ACESFilmicToneMapping:T.NoToneMapping;
   renderer.toneMappingExposure=1.15;
   const f=frames[quality];
   f.render(()=>renderer.render(scene,camera));
   gl.readPixels(0,0,432,300,gl.RGBA,gl.UNSIGNED_BYTE,data);
   let coverage=0;
   // Colors 22 (background R) and 230 (edge R) are untouched solids;
   // in-between red along the known edge demonstrates subpixel coverage.
   for(let y=48;y<252;y++)for(let x=125;x<390;x++){
    const q=data[(y*432+x)*4];
    if(q>29 && q<221)coverage++;
   }
   return {stats:f.stats(),coverage,swatch:[...data.slice((55*432+78)*4,(55*432+78)*4+4)],
    image:renderer.domElement.toDataURL('image/png').split(',')[1]};
  };
 });
 const rows=[];
 for(const q of ['off','low','balanced','high']){
  const {image,...row}=await page.evaluate(q=>runR13Fixture({quality:q}),q);
  await fs.writeFile(out+'/diagonal-'+q+'.png',Buffer.from(image,'base64'));
  const hud=await page.locator('#hud').screenshot();
  rows.push({quality:q,...row,hudSha256:hash(hud)});
 }
 assert.equal(rows[0].coverage,0);
 for(const row of rows.slice(1)){
  assert.ok(row.coverage>64,JSON.stringify(row));
  assert.ok(row.swatch.slice(0,3).every((v,k)=>Math.abs(v-rows[0].swatch[k])<=2));
  assert.equal(row.hudSha256,rows[0].hudSha256);
 }
 const {swatch:acesOff}=await page.evaluate(()=>runR13Fixture({quality:'off',tone:'aces'}));
 const {swatch:acesFxaa}=await page.evaluate(()=>runR13Fixture({quality:'balanced',tone:'aces'}));
 assert.notDeepEqual(acesOff,rows[0].swatch);
 assert.ok(acesOff.slice(0,3).every((v,k)=>Math.abs(v-acesFxaa[k])<=2));
 assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/pixel-fixture.json',JSON.stringify({pass:true,rows,aces:{off:acesOff,fxaa:acesFxaa},errors},null,2));
 console.log(JSON.stringify({rows,aces:{off:acesOff,fxaa:acesFxaa},errors}));
}finally{await browser.close();}
