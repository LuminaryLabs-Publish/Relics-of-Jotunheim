import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
const base=process.env.BASE_URL??'http://127.0.0.1:4173/',out=process.env.REVIEW_OUT??'artifacts/r11';
fs.mkdirSync(out,{recursive:true});const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const p=await b.newPage({viewport:{width:640,height:384}}),errors=[],rows=[];
p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error'||/GL_INVALID|INVALID_OPERATION|Framebuffer/.test(e.text()))errors.push(e.text());});
const open=async (query)=>{
 await p.goto(base+'?expedition=0&capture=r11&'+query,{waitUntil:'commit',timeout:95000});
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:130000});
};
const capture=async (name,eye,look,time=20)=>{
 const png=await p.evaluate(args=>{r7WorldShot(args);return document.querySelector('canvas[data-engine]').toDataURL('image/png').split(',')[1];},{eye,look,time});
 const data=Buffer.from(png,'base64');fs.writeFileSync(out+'/'+name+'.png',data);
 const read=async key=>JSON.parse(await p.locator('aside').getAttribute('data-'+key));
 const row={name,frameHash:createHash('sha256').update(data).digest('hex'),volume:await read('volume'),render:await read('render-pass')};rows.push(row);
 console.log(name,row.render?.draws,row.render?.triangles,row.render?.world?.resident,row.volume?.shadows);
};
try{
 for(let i=1;i<=5;i++){await open('r11Pass='+i);await capture('forest-pass-0'+i,[-23,2.15,-20],[24,7.8,2]);}
 await capture('river-crossing',[-15,6.6,-169],[-2,1.75,-157],23);
 await capture('river-ripples',[-15,1.45,-157],[-6,1.3,-153],23);
 await capture('river-ripples-later',[-15,1.45,-157],[-6,1.3,-153],27.3);
 await capture('outland-road',[-2,5.6,-315],[-5,1.6,-341],27.3);
 await capture('pine-shape-and-clouds',[8,2,-20],[18,6,5],27.3);
 await open('r11Pass=5&volume=low');await capture('fallback-low',[-23,2.15,-20],[24,7.8,2]);
 assert.equal(new Set(rows.slice(0,5).map(x=>x.frameHash)).size,5);
 assert.notEqual(rows.find(x=>x.name==='river-ripples').frameHash,rows.find(x=>x.name==='river-ripples-later').frameHash);
 assert.ok(rows.at(-1).volume.steps<rows[4].volume.steps);
 assert.ok(rows[4].volume.shadows&&rows[4].volume.renderPass===5&&rows[4].render.sky.cloudTier===5);
 assert.ok(rows.every(x=>x.render.world.peak<=25&&x.render.draws>0));
 assert.deepEqual(errors,[]);
 fs.writeFileSync(out+'/render-browser.json',JSON.stringify({pass:true,chromeSoftwareWebGL:true,rows,errors},null,2));
}finally{console.log(errors);await b.close();}
