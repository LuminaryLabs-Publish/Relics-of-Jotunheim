import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {enemyCatalog,resolveEnemyRecipe} from '../src/r13-enemy-catalog.js';
import {createR13EnemyModel} from '../src/r13-enemy-model.js';
if(!globalThis.FileReader)globalThis.FileReader=class {
 readAsArrayBuffer(blob){blob.arrayBuffer().then(r=>{this.result=r;this.onloadend?.();},e=>this.onerror?.(e));}
 readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result='data:'+blob.type+';base64,'+Buffer.from(b).toString('base64');this.onloadend?.();},e=>this.onerror?.(e));}
};
const folder=process.argv[2]??'artifacts/r13-enemy-exports';
await fs.mkdir(folder,{recursive:true});
const exporter=new GLTFExporter(),loader=new GLTFLoader(),results=[];
for(const rival of enemyCatalog){
 const recipe=resolveEnemyRecipe(rival.id,90121+rival.region*109);
 const model=createR13EnemyModel(recipe);model.group.userData={authoredId:rival.id,visualForm:model.description.form,kitRecipes:rival.kitIds,seed:recipe.seed};
 model.group.updateMatrixWorld(true);
 const file=rival.id+'.glb';
 const payload=await exporter.parseAsync(model.group,{binary:true,onlyVisible:true,trs:true});
 const bytes=Buffer.from(payload),g=await loader.parseAsync(payload,'');
 const bounds=new T.Box3().setFromObject(g.scene);let meshCount=0;
 g.scene.traverse(o=>{if(o.isMesh){meshCount++;assert(o.geometry.attributes.position.count>0);assert(o.material.isMeshStandardMaterial);}});
 const size=bounds.getSize(new T.Vector3());assert(meshCount>=8&&[size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.05),rival.id+' bounds '+size.toArray()+' meshes '+meshCount);
 assert.equal(g.scene.getObjectByProperty('userData',model.group.userData),undefined,'loaded data is reconstructed');
 const imported=g.scene.children[0];assert.equal(imported.userData.authoredId,rival.id);
 await fs.writeFile(path.join(folder,file),bytes);
 results.push({id:rival.id,file,mode:rival.tactics.mode,form:model.description.form,bytes:bytes.length,meshCount,size:size.toArray().map(v=>+v.toFixed(4)),sha256:createHash('sha256').update(bytes).digest('hex')});
 model.dispose();g.scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
}
await fs.writeFile(path.join(folder,'manifest.json'),JSON.stringify({pass:true,scope:'All 54 reusable neutral-pose GLB exports; runtime procedural animation lives in the source model kit, not in these exports.',models:results},null,2)+'\n');
console.log('Exported and re-imported '+results.length+' GLBs.');
