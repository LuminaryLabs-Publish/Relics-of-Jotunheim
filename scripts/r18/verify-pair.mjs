import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL??'http://127.0.0.1:43804/',browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],report={};
const p=await browser.newPage({viewport:{width:1160,height:800}});
p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function nearest(a,b){
 // Distances between imported customer-visible vertex positions regardless of
 // per-tool corner splitting or reordered vertex/index buffers.
 const grid=new Map(),bin=.001,key=(x,y,z)=>[x,y,z].join(',');
 for(let i=0;i<b.length;i+=4){const x=b[i],y=b[i+1],z=b[i+2],k=key(Math.floor(x/bin),Math.floor(y/bin),Math.floor(z/bin)),list=grid.get(k)??[];
  list.push([x,y,z]);grid.set(k,list);}
 let max=0,s=0,all=0,outside=0;
 for(let i=0;i<a.length;i+=4){const x=a[i],y=a[i+1],z=a[i+2],ix=Math.floor(x/bin),iy=Math.floor(y/bin),iz=Math.floor(z/bin);
  let best=Infinity;
  for(let j=ix-1;j<=ix+1;j++)for(let k=iy-1;k<=iy+1;k++)for(let l=iz-1;l<=iz+1;l++){
   const set=grid.get(key(j,k,l));if(set)for(const v of set)best=Math.min(best,Math.hypot(x-v[0],y-v[1],z-v[2]));
  }
  if(!Number.isFinite(best)){outside++;continue;}all++;s+=best;max=Math.max(max,best);
 }
 return {matched:all,outside1mmCellNeighborhood:outside,maxMatchedMeters:max,meanMatchedMeters:s/Math.max(1,all)};
}
try{
 await p.goto(base+'r18-compare.html',{waitUntil:'commit'});
 await p.waitForFunction(()=>!!window.r18Shot,null,{timeout:120000});
 for(const [name,t,clip] of [['Neutral',0,'KneeCheck'],['Knee check',.5,'KneeCheck'],...(process.env.CHECK_WALK?[['Generated walk',.375,'Walk']]:[])]){
  const [a,b]=await p.evaluate(([secs,clip])=>window.r18Shot(secs,secs?.73:.36,clip),[t,clip]);
  const ab=nearest(a.verts,b.verts),ba=nearest(b.verts,a.verts);
  const bmap=new Map(b.bones),maxBone=Math.max(...a.bones.map(([id,v])=>dist(v,bmap.get(id))));
  const bounds=Math.max(...a.box.map((v,i)=>Math.abs(v-b.box[i])));
  const w=maxWeightError(a.verts,b.verts);
  report[name]={matchWithin0p1mm:Math.max(bounds,maxBone,ab.maxMatchedMeters,ba.maxMatchedMeters)<=.0001&&ab.outside1mmCellNeighborhood===0&&ba.outside1mmCellNeighborhood===0,forward:ab,reverse:ba,boundDeltaMeters:bounds,maxJointDeltaMeters:maxBone,maxWeightSumError:w,
   blender:{vertices:a.verts.length/4,triangles:a.triangles,joints:a.bones.length,clip:a.clip},
   nexus:{vertices:b.verts.length/4,triangles:b.triangles,joints:b.bones.length,clip:b.clip}};
  assert.equal(a.bones.length,22);assert.equal(b.bones.length,22);
  assert.ok(w<1e-5);
  assert.ok(a.clip.some(c=>c[0].endsWith(clip)));assert.ok(b.clip.some(c=>c[0].endsWith(clip)));
  assert.equal(a.triangles,b.triangles,'native export triangle count');
  report[name].pixels=await p.evaluate(()=>{
   const surfaces=[...document.querySelectorAll('.screen canvas')],w=surfaces[0].width,h=surfaces[0].height,c=document.createElement('canvas');c.width=w;c.height=h;
   const ctx=c.getContext('2d',{willReadFrequently:true});
   const arrays=surfaces.map(src=>{ctx.clearRect(0,0,w,h);ctx.drawImage(src,0,0,w,h);return ctx.getImageData(0,0,w,h).data;});
   let sum=0,changed=0;for(let i=0;i<w*h*4;i+=4){
    let peak=0;for(let j=0;j<3;j++){const d=Math.abs(arrays[0][i+j]-arrays[1][i+j]);peak=Math.max(d,peak);sum+=d;}
    if(peak>4)changed++;
   }
   return {meanRGBDelta255:sum/(w*h*3),fractionPixelsOver4of255:changed/(w*h)};
  });
  await p.locator('#proof').screenshot({path:'artifacts/r18/Blender vs Nexus - '+name+'.png'});
 }
 function maxWeightError(...rows){
  let w=0;for(const a of rows)for(let j=3;j<a.length;j+=4)w=Math.max(w,Math.abs(a[j]-1));return w;
 }
 assert.deepEqual(errors,[]);
 await writeFile('artifacts/r18/paired-webgl.json',JSON.stringify({pass:true,report,errors},null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}catch(e){await writeFile('artifacts/r18/paired-webgl.json',JSON.stringify({pass:false,report,errors,failure:String(e)},null,2)+'\n');throw e;}
finally{await browser.close();}
