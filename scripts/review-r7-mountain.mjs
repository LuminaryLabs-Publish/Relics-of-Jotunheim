import {createServer} from 'vite';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
const out='artifacts/r7-mountain', b=await chromium.launch({
 executablePath:process.env.CHROMIUM||undefined,
 args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']
});
const server=await createServer({server:{host:'127.0.0.1',port:0}});
await server.listen();
try{
 const addr=server.httpServer.address(), page=await b.newPage();
 const failures=[], hash=s=>createHash('sha256').update(s).digest('hex');
 page.on('pageerror',e=>failures.push(e.message));page.on('console',m=>{if(m.type()==='error')failures.push(m.text());});
 await page.goto(`http://127.0.0.1:${addr.port}/src/r7-mountain-kit.js`);
 await mkdir(out,{recursive:true});
 const result=await page.evaluate(async()=>{
  const [T,{makeR7Mountain}]=await Promise.all([import('/node_modules/three/build/three.module.js'),import('/src/r7-mountain-kit.js')]);
  const scene=new T.Scene();scene.background=new T.Color('#d6e1e6');
  const amb=new T.HemisphereLight('#f2f8ff','#6b665b',2.45),sun=new T.DirectionalLight('#fff1d4',2.6);
  sun.position.set(-2,5,2);scene.add(amb,sun);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  const camera=new T.OrthographicCamera(-1.28,1.28,1.28,-1.28,.1,50);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0});
  const clay=new T.MeshStandardMaterial({color:'#96928b',roughness:.88,metalness:0});
  const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:'#aebec2',roughness:1}));
  floor.rotateX(-Math.PI/2);floor.position.y=-.083;scene.add(floor);
  const frame=(g,size,yaw,low=false,plain=false)=>{
   const m=new T.Mesh(g,plain?clay:mat);scene.add(m);renderer.setSize(size,size,false);
   camera.position.set(Math.sin(yaw)*4,low?1.48:2.2,Math.cos(yaw)*4);camera.lookAt(0,.64,0);
   renderer.render(scene,camera);scene.remove(m);
   return renderer.domElement;
  };
  const board=(columns,rows,size)=>{
   const c=document.createElement('canvas');c.width=columns*size;c.height=rows*(size+20);const cx=c.getContext('2d');
   const put=(i,frame,label)=>{const x=(i%columns)*size,y=Math.floor(i/columns)*(size+20);
    cx.fillStyle='#233039';cx.fillRect(x,y,size,size+20);cx.drawImage(frame,x+1,y+1,size-2,size-2);
    cx.fillStyle='#eff3ed';cx.font='12px monospace';cx.fillText(label,x+5,y+size+13);
   };
   return {put,export:()=>c.toDataURL('image/png').split(',')[1]};
  };
  const grid=board(10,10,126),all=[], unique=[];
  for(let i=0;i<100;i++){
   const g=makeR7Mountain(i),c=frame(g,126,.63);
   unique.push(c.toDataURL());grid.put(i,c,`#${String(i).padStart(2,'0')} ${g.userData.recipe.family}`);
   const {seed,family,erosion,layers,snow}=g.userData.recipe;
   all.push({index:i,seed,family,controls:{erosion,layers,snow},peak:Number(g.boundingBox.max.y.toFixed(4)),lod0:g.index.count/3});
   g.dispose();
  }
  const m=makeR7Mountain(43),views=board(3,2,330),angles=[.63,1.89,3.14,4.4,5.66,.63];
  angles.forEach((a,i)=>views.put(i,frame(m,330,a,i===3,i===5),['three-quarter','east','back','low west','west','clay'][i]));
  const hero=frame(m,790,.63).toDataURL('image/png').split(',')[1];m.dispose();renderer.dispose();
  return {grid:grid.export(),views:views.export(),hero,count:new Set(unique).size,all};
 });
 if(failures.length||result.count!==100)throw new Error(JSON.stringify({failures,count:result.count}));
 const evidence={asset:'R7 Mountains',count:result.count,meshStats:result.all,frames:{}};
 for(const name of ['grid','views','hero']){
  const bytes=Buffer.from(result[name],'base64');await writeFile(resolve(out,name+'.png'),bytes);evidence.frames[name]=hash(bytes);
 }
 await writeFile(resolve(out,'review.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(JSON.stringify({frames:3,distinctCanvasFrames:result.count,output:out}));
}finally{await b.close();await server.close();}
