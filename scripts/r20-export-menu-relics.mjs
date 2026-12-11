import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MENU_RELICS,createMenuRelic} from '../src/runtime/relic-token-kit.js';
globalThis.FileReader??=class{result=null;onloadend=null;onerror=null;async readAsArrayBuffer(blob){try{this.result=await blob.arrayBuffer();this.onloadend?.();}catch(e){this.onerror?.(e);}}};
globalThis.ProgressEvent??=class{constructor(type,opts){this.type=type;Object.assign(this,opts);}};
const dir=process.argv[2]??'artifacts/r20/menu-tokens';
await mkdir(dir,{recursive:true});
const files=[];
for(const recipe of MENU_RELICS){
 const model=createMenuRelic(recipe),name=recipe.id+'.glb';
 const bytes=Buffer.from(await new GLTFExporter().parseAsync(model,{binary:true}));
 await writeFile(dir+'/'+name,bytes);
 const readback=await readFile(dir+'/'+name);
 const {scene}=await new GLTFLoader().parseAsync(readback.buffer.slice(readback.byteOffset,readback.byteOffset+readback.length),'');
 const dims=new T.Box3().setFromObject(scene).getSize(new T.Vector3()).toArray();
 let triangles=0;scene.traverse(x=>{if(x.isMesh)triangles+=(x.geometry.index?.count??x.geometry.attributes.position.count)/3;});
 assert.ok(dims.every(x=>Number.isFinite(x)&&x>.06));assert.ok(triangles>80);
 files.push({name,recipe,triangles,dimensions:dims,sizeBytes:bytes.length,sha256:createHash('sha256').update(readback).digest('hex'),reimport:true});
}
await writeFile(dir+'/manifest.json',JSON.stringify({schema:'roj.menu-relic-export/1',files},null,2)+'\n');
console.log('Exported and reimported',files.length,'relic GLBs');
