import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {makeSpruce} from '../src/spruce-kit.js';
globalThis.FileReader??=class {
 readAsArrayBuffer(blob){
  blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();}).catch(e=>this.onerror?.(e));
 }
};
const root='artifacts/spruce/exports';mkdirSync(root,{recursive:true});
const checks=[],runtime=[];mkdirSync("public/expedition/spruce",{recursive:true});
for(const seed of [3083,8317,4149])for(const lod of [0,1]){
 const t=makeSpruce(seed,{stage:11,lod}),source=new T.Scene();
 for(const [kind,g] of Object.entries(t.parts)){
  if(!g)continue;
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='needles'?.69:.88,metalness:0,side:kind==='bark'?T.FrontSide:T.DoubleSide}));
  mesh.name=kind;source.add(mesh);
 }
 const glb=await new GLTFExporter().parseAsync(source,{binary:true});
 const recovered=await new GLTFLoader().parseAsync(glb,'');let n=0,faces=0;
 recovered.scene.traverse(o=>{if(o.isMesh){n++;faces+=o.geometry.index.count/3;assert.equal(o.material.metalness,0);}});
 assert.equal(n,source.children.length);
 assert.equal(faces,Object.values(t.stats.triangles).reduce((a,b)=>a+b,0));
 const a=new T.Box3().setFromObject(source),b=new T.Box3().setFromObject(recovered.scene);
 assert.ok(a.min.distanceTo(b.min)<1e-5&&a.max.distanceTo(b.max)<1e-5);
 const file='Spruce-'+seed+'-LOD'+lod+'.glb';writeFileSync(root+'/'+file,new Uint8Array(glb));writeFileSync('public/expedition/spruce/'+file,new Uint8Array(glb));runtime.push({file,seed,lod,H:t.H,stage:t.stage,stats:t.stats});
 checks.push({file,lod,faces,sha256:createHash('sha256').update(new Uint8Array(glb)).digest('hex'),roundTrip:true});
}
writeFileSync(root+'/validation.json',JSON.stringify({scope:'Static source geometry and standard PBR parameters; custom bark grain and live wind are supplied by the Relics runtime kit.',checks},null,2)+'\n');
writeFileSync('public/expedition/spruce/variants.json',JSON.stringify(runtime,null,2)+'\n');console.log(checks);
