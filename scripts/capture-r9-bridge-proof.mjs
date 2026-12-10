import {chromium} from 'playwright';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try{
 const p=await b.newPage({viewport:{width:720,height:432}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.BASE_URL??'http://127.0.0.1:4199/')+'?expedition=0&capture=r9&volume=off');
 await p.waitForFunction(()=>globalThis.r7WorldShot,null,{timeout:90000});
 for(const [n,shot] of [['Bridge Structure',{eye:[-14,4.4,-150.5],look:[-5,.1,-156]}],['Bridge Below Deck',{eye:[-11,1.5,-158],look:[-5,.1,-156]}]]){
  await p.evaluate(v=>r7WorldShot(v),shot);await p.locator('canvas[data-engine]').screenshot({path:'artifacts/r9/'+n+'.png'});
 }
 if(errors.length)throw Error(JSON.stringify(errors));
}finally{await b.close();}
