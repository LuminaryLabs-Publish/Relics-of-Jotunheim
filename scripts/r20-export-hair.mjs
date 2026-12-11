import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {HAIR_STYLES,resolveCharacterRecipe} from '../src/character-kit/recipe.js';
import {createProceduralHair} from '../src/character-kit/hair-kit.js';
import {bindMap} from '../src/character-kit/surface.js';

globalThis.FileReader??=class{result=null;onloadend=null;onerror=null;async readAsArrayBuffer(blob){try{this.result=await blob.arrayBuffer();this.onloadend?.();}catch(e){this.onerror?.(e);}}};
globalThis.ProgressEvent??=class{constructor(type,opts){this.type=type;Object.assign(this,opts);}};
const dir=process.argv[2]??'artifacts/r20/hair-assets',seed=Number(process.argv[3]??93),styles=process.argv[4]?[process.argv[4]]:HAIR_STYLES.filter(h=>h!=='bald');
await mkdir(dir,{recursive:true});
const files=[];
for(const hair of styles)for(const lod of ['hero','crowd']){
 const recipe=resolveCharacterRecipe({age:20,hair,seed,hairColor:'auburn'}),unit=createProceduralHair({recipe,map:bindMap(recipe),lod});
 if(!unit)throw Error('Bald intentionally has no mesh.');
 const bytes=await new GLTFExporter().parseAsync(unit,{binary:true});
 const asset=await new GLTFLoader().parseAsync(bytes,'');
 const all=[];let metadata=null;asset.scene.traverse(o=>{if(o.isMesh)all.push(o);if(o.userData.kit==='roj.seeded-hair/1')metadata=o.userData;});
 const basename=hair+'-'+lod+'-'+seed+'.glb';
 const triangles=all.reduce((n,x)=>n+x.geometry.index.count/3,0);
 assert.ok(triangles>100&&all.length===2&&metadata.lod===lod);
 const dimensions=new T.Box3().setFromObject(asset.scene).getSize(new T.Vector3()).toArray();
 const fp=Buffer.from(bytes);await writeFile(dir+'/'+basename,fp);
 files.push({file:basename,sha256:createHash('sha256').update(fp).digest('hex'),triangles,dimensions,lod,design:unit.userData.recipe});
}
await writeFile(dir+'/manifest.json',JSON.stringify({schema:'roj.seeded-hair/1',pivot:'head bone local / metres',files},null,2)+'\n');
console.log('Exported and reimported '+files.length+' fitted hair assets.');
