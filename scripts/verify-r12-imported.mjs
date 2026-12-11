import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const url=new URL(process.env.BASE_URL??'http://127.0.0.1:43221/');
url.searchParams.set('fighter','pass32');
const folder='artifacts/r12-player';
await mkdir(folder,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:352,height:216}}),errors=[],assets=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{
 if(r.url().includes('pass32')&&r.url().includes('.glb'))assets.push({name:new URL(r.url()).pathname.split('/').at(-1),status:r.status()});
 if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+r.url());
});
try {
 await page.goto(url.href,{waitUntil:'commit',timeout:25000});
 await page.waitForFunction(()=>/Pass 32 fallback.*(?:Clips: 16|16 animations loaded)/.test(document.querySelector('#roj-status')?.textContent||''),null,{timeout:60000});
 const status=await page.locator('#roj-status').textContent({timeout:5000});
 assert.match(status,/Pass 32 fallback/);assert.ok(assets.some(x=>x.status===200));assert.deepEqual(errors,[]);
 const r={pass:true,url:url.href,status,assets,errors};
 await writeFile(folder+'/fighter-import.json',JSON.stringify(r,null,2)+'\n');console.log(r);
}catch(e){
 const r={pass:false,url:url.href,errors,assets,failure:String(e)};
 await writeFile(folder+'/fighter-import.json',JSON.stringify(r,null,2)+'\n');console.log(r);process.exitCode=1;
} finally {await browser.close();}
