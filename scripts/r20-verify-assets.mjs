import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
globalThis.ProgressEvent??=class{constructor(type,opts){this.type=type;Object.assign(this,opts);}};
const dir=process.argv[2]??'artifacts/r20/assets',manifest=JSON.parse(await readFile(dir+'/manifest.json','utf8')),out=[];
for(const model of manifest.files){
 const b=await readFile(dir+'/'+model.file);
 assert.equal(createHash('sha256').update(b).digest('hex'),model.sha256);
 const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
 assert.deepEqual(gltf.animations.map(a=>a.name),model.clips);
 let meshes=0,bones=0;gltf.scene.traverse(x=>{meshes+=x.isMesh?1:0;bones+=x.isBone?1:0;});
 assert.ok(meshes>0);if(model.recipe)assert.equal(bones,22);
 out.push({file:model.file,meshes,bones,clips:model.clips.length,sha256:model.sha256});
}
await writeFile(dir+'/reimport-verification.json',JSON.stringify({pass:true,outputs:out},null,2)+'\n');
console.log('Reimported',out.length,'GLB assets');
