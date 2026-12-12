import {chromium} from 'playwright';import {writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const b=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const p=await b.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await p.goto('http://127.0.0.1:9215/sdf-kit/test/native-webgl2.html');
 await Promise.race([p.waitForFunction(()=>window.sdfWitness,{}, {timeout:12000}),new Promise((_,r)=>p.on('pageerror',r))]);
 const w=await p.evaluate(()=>sdfWitness);assert.deepEqual(errors,[]);assert.equal(w.glError,0);assert.ok(w.inside>6&&w.outside>6);
 assert.ok(w.maxError<=w.maxQuantUnit*.65,JSON.stringify(w));
 await writeFile('sdf-kit/evidence/native-webgl2.json',JSON.stringify(w,null,2));console.log({n:w.n,inside:w.inside,outside:w.outside,maxError:w.maxError,quantUnit:w.maxQuantUnit});
}finally{await b.close()}
