import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out=process.env.REVIEW_OUT??'artifacts/r12-lighting';
const base=process.env.BASE_URL??'http://127.0.0.1:43229/';
const rows=[],errors=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await browser.newPage({viewport:{width:576,height:344}});
p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION|Framebuffer/.test(e.text()))errors.push(e.text());});
const open=async (quality)=>{
 await p.goto(base+'?expedition=0&capture=r12&r11Pass=5&perf=1&volume='+quality,{waitUntil:'commit',timeout:95000});
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:95000});
};
const oldShot=(i)=>{
 const q=i/39,t=q*q*(3-2*q);
 return {eye:[-27+6*t,2.4,-24+6*t],look:[27,8+6*t,1+5*t],delta:.045,time:42+q*14};
};
const capture=async (name,pose,quality)=>{
 const data=await p.evaluate(args=>{
  const start=performance.now();
  r7WorldShot(args);globalThis.rojCaptureFinish?.();
  const renderMs=performance.now()-start, canvas=document.querySelector('canvas[data-engine]');
  return {renderMs, png:canvas.toDataURL('image/png').split(',')[1],
   volume:JSON.parse(document.querySelector('aside').dataset.volume),render:JSON.parse(document.querySelector('aside').dataset.renderPass)};
 },pose);
 const {png,...row}=data, bytes=Buffer.from(png,'base64');
 await writeFile(out+'/'+name+'.png',bytes);
 rows.push({name,quality,pose,...row,sha256:createHash('sha256').update(bytes).digest('hex')});
};
try{
 await mkdir(out,{recursive:true});
 await open('balanced');
 for(const i of [10,16,20,24,28])await capture('old-camera-cleared-'+i,oldShot(i),'balanced');
 const bank={eye:[-15,1.45,-157],look:[-6,1.3,-153],time:23,delta:1/30};
 await capture('moving-water-near',bank,'balanced');
 await capture('moving-water-next',{...bank,time:23.2,delta:.2},'balanced');
 await open('low');
 await capture('old-camera-low-20',oldShot(20),'low');
 const good=rows.find(x=>x.name==='old-camera-cleared-20'),low=rows.at(-1);
 assert.equal(good.render.sky.backgroundTriangles,2);
 assert.equal(good.volume.stableMarch,true);
 assert.equal(low.volume.stableMarch,true);
 assert.equal(low.volume.contact,0);assert.equal(low.volume.detail,0);
 const rays=x=>x.volume.steps*x.volume.integralWidth*x.volume.integralHeight;
 assert.ok(rays(low)<rays(good)*.25);
 assert.notEqual(rows.find(x=>x.name==='moving-water-near').sha256,rows.find(x=>x.name==='moving-water-next').sha256);
 assert.deepEqual(errors,[]);
 const report={pass:true,renderer:'Chromium software WebGL (not hardware FPS)',workload:{balancedPixelSteps:rays(good),lowPixelSteps:rays(low)},rows,errors};
 await writeFile(out+'/optics-browser.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({pass:report.pass,workload:report.workload,captures:rows.length,errors}));
}finally{await browser.close();}
