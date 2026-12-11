import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const root='artifacts/r21-lighting';await mkdir(root+'/frames',{recursive:true});
const errors=[],rows=[];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await browser.newPage({viewport:{width:478,height:270}});
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('console',e=>{if(e.type()==='error'&&!e.text().includes('404'))errors.push(e.text());});
 await p.goto(process.env.LIGHT_LAB+'scripts/r21-lighting-lab.html');
 await p.waitForFunction(()=>!!window.r21LightShot,{},{timeout:90000});
 const render=(kit,edition,angle,secs)=>p.evaluate(([q,i,a,s])=>window.r21LightShot(q,i,a,s),[kit,edition,angle,secs]);
 for(const kit of ['sky','volume','weather']){
  for(let i=0;i<4;i++){
   const {png,...data}=await render(kit,i,0,28);const buf=Buffer.from(png,'base64');
   rows.push({kit,pass:i,sha256:createHash('sha256').update(buf).digest('hex'),...data});
   await writeFile(root+'/'+kit+'-pass'+i+'.png',buf);
  }
  for(const [i,view] of [-.52,.53].entries()){
   const {png}=await render(kit,3,view,28);await writeFile(root+'/'+kit+'-view'+(i+1)+'.png',Buffer.from(png,'base64'));
  }
  assert.equal(new Set(rows.filter(x=>x.kit===kit).map(x=>x.sha256)).size,4);
  for(let j=0;j<10;j++)for(const pass of [0,3]){
   const {png}=await render(kit,pass,-.25+.055*j,28+j*.18);
   await writeFile(root+'/frames/'+kit+'-'+pass+'-'+String(j).padStart(3,'0')+'.png',Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
 assert.ok(rows.some(r=>r.volume&&r.volume.shadows&&!r.volume.fallback));
 await writeFile(root+'/webgl-review.json',JSON.stringify({verified:true,rows,errors},null,2)+'\n');
}catch(e){await writeFile(root+'/webgl-review.json',JSON.stringify({verified:false,rows,errors,error:String(e)},null,2));throw e;}
finally {await browser.close();}
