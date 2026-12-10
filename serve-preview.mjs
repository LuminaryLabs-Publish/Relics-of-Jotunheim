import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const types={'html':'text/html','js':'text/javascript','json':'application/json','glb':'model/gltf-binary','css':'text/css'};
const root=new URL('./dist/',import.meta.url);
createServer(async (req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost'), path=decodeURIComponent(url.pathname).slice(1)||'index.html';
  if(!/^[A-Za-z0-9_./-]+$/.test(path)||path.split('/').includes('..'))throw Error('invalid path');
  const bytes=await readFile(new URL(path,root));
  res.writeHead(200,{'Content-Type':types[path.split('.').pop()]||'application/octet-stream'});res.end(bytes);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(4173,'127.0.0.1',()=>console.log('Relics: http://127.0.0.1:4173/?expedition=0'));
