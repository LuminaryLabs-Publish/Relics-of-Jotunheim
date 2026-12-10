// Run with the sandbox's Vite dev server active. Renders real pixels in Chromium.
import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH??process.env.CHROMIUM??'/usr/bin/chromium',
  args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:768,height:432}});
  const errors=[];
  page.on('console', e=>{if(e.type()==='error') errors.push(e.text());});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/r11-water-fixture',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;background:#172932}</style>'}));
  await page.goto((process.env.R11_WATER_URL??'http://127.0.0.1:4761')+'/r11-water-fixture');
  const receipt=await page.evaluate(async () => {
    const [T,{createR11WaterKit}]=await Promise.all([
      import('/node_modules/three/build/three.module.js'), import('/src/r11-water-kit.js')
    ]);
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(768,432);document.body.appendChild(renderer.domElement);
    const scene=new T.Scene();scene.background=new T.Color('#172932');
    const camera=new T.PerspectiveCamera(42,768/432,.3,60);
    camera.position.set(-49,7,6);camera.lookAt(-48,0,0);
    scene.add(new T.HemisphereLight(0xfff7e2,0x334f62,2));
    const sun=new T.DirectionalLight(0xfff2d4,2.1);sun.position.set(-42,8,-6);scene.add(sun);
    const ground=new T.Mesh(new T.BoxGeometry(22,.08,9),new T.MeshStandardMaterial({color:'#455148',roughness:.84}));
    ground.position.set(-48,-.09,0);scene.add(ground);
    const g=new T.PlaneGeometry(8,5,8,10);g.rotateX(-Math.PI/2);
    const p=g.attributes.position;const d=[];
    for(let i=0;i<p.count;i++)d.push(.97*(1-Math.abs(p.getZ(i))/2.5));
    g.setAttribute('riverDepth',new T.Float32BufferAttribute(d,1));
    const left=new T.Mesh(g),right=new T.Mesh(g);left.position.x=-52;right.position.x=-44;
    scene.add(left,right);
    function pixels(){
      const gl=renderer.getContext(),data=new Uint8Array(768*432*4);
      gl.readPixels(0,0,768,432,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;
    }
    function delta(a,b){return a.reduce((n,p,i)=>n+(Math.abs(p-b[i])>=2?1:0),0);}
    const results=[];
    for(let pass=1;pass<=5;pass++)for(const quality of ['low','balanced','high']){
      const kit=createR11WaterKit({pass,quality,depthAttribute:true});
      left.material=right.material=kit.material;
      renderer.render(scene,camera);const base=pixels();
      for(let i=0;i<24;i++)kit.tick(1/60);
      renderer.render(scene,camera);const changed=delta(base,pixels());
      results.push({pass,quality,bands:kit.bands,changedChannels:changed,drawCalls:renderer.info.render.calls});
      if(pass!==5||quality!=='high')kit.material.dispose();
    }
    const fallback=createR11WaterKit({pass:5,depthAttribute:false});
    const high=left.material;left.material=right.material=fallback.material;
    renderer.render(scene,camera);const depthFadeDifference=delta(pixels(),(()=>{left.material=right.material=high;renderer.render(scene,camera);return pixels();})());
    fallback.material.dispose();
    const split = pixels();
    const uncutGeometry = new T.PlaneGeometry(16,5,16,10); uncutGeometry.rotateX(-Math.PI/2);
    const depths = Array.from({length:uncutGeometry.attributes.position.count}, (_,i) =>
      .97*(1-Math.abs(uncutGeometry.attributes.position.getZ(i))/2.5));
    uncutGeometry.setAttribute('riverDepth',new T.Float32BufferAttribute(depths,1));
    const uncut = new T.Mesh(uncutGeometry,high); uncut.position.x=-48;
    left.visible=right.visible=false; scene.add(uncut);renderer.render(scene,camera);
    const seamDifference=delta(split,pixels());
    scene.remove(uncut);uncutGeometry.dispose();left.visible=right.visible=true;renderer.render(scene,camera);
    return {seamDifference,driver:renderer.getContext().getParameter(renderer.getContext().RENDERER),cases:results,depthFadeDifference};
  });
  assert.deepEqual(errors,[]);
  assert.equal(receipt.cases.length,15);
  assert.ok(receipt.cases.every(c=>c.changedChannels>1000&&c.drawCalls===3));
  assert.ok(receipt.depthFadeDifference>10000);
  assert.ok(receipt.seamDifference<100,JSON.stringify(receipt));
  await mkdir('artifacts/r11-water',{recursive:true});
  await page.screenshot({path:'artifacts/r11-water/signed-patch-water.png'});
  await writeFile('artifacts/r11-water/browser.json',JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt,null,2));
} finally { await browser.close(); }
