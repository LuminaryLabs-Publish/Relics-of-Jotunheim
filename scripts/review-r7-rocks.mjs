// Regenerate local contact sheets from actual WebGL meshes (not concept art).
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const dir=resolve('artifacts/rocks-r7');mkdirSync(dir,{recursive:true});
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript'};
const server=createServer((req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname.slice(1);
  const allowed=['src/r7-rock-kit.js','src/kit-noise.js','node_modules/three/build/','node_modules/three/examples/jsm/utils/'];
  if(path&&(!allowed.some(x=>path===x||x.endsWith('/')&&path.startsWith(x))||path.includes('..')))throw Error('not found');
  const body=readFileSync(path||'scripts/r7-rock-gallery.html');
  res.writeHead(200,{'Content-Type':types[extname(path)||'.html']??'text/plain'});res.end(body);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 const flags=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'];
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM||undefined,args:flags});
 const page=await browser.newPage({viewport:{width:1600,height:1500}});
 const errors=[];
 page.on('pageerror',e=>{console.error(e);errors.push(String(e));});page.on('console',x=>{if(x.type()==='error'){console.error(x.text());errors.push(x.text());};});
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>window.rockReport,undefined,{timeout:90_000});
 await page.locator('#variants').screenshot({path:resolve(dir,'100-rock-variants.png')});
 await page.locator('#inspection').screenshot({path:resolve(dir,'rock-clay-multiview.png')});
 assert.equal(errors.length,0,JSON.stringify(errors));
 const report=await page.evaluate(()=>window.rockReport);
 assert.equal(report.tiles,100);assert.equal(report.uniqueTilePixels,100);
 writeFileSync(resolve(dir,'review.json'),JSON.stringify({...report,screenshots:readdirSync(dir).filter(x=>x.endsWith('.png'))},null,2)+'\n');
 console.log(JSON.stringify({...report,rows:report.rows.length}));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
