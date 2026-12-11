import {readFile,writeFile} from 'node:fs/promises';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createFoundryCharacter,bakeCharacterClips,defineCharacterProfile,LINEAGES} from '../src/character-kit/index.js';
// Three's binary exporter uses FileReader for Blob conversion. This shim
// supplies that one API in Node; the character kit itself has no DOM dependency.
if(typeof globalThis.FileReader==='undefined')globalThis.FileReader=class{
 result=null;onloadend=null;onerror=null;
 async readAsArrayBuffer(blob){try{this.result=await blob.arrayBuffer();this.onloadend?.();}catch(e){this.onerror?.(e);}}
 async readAsDataURL(blob){try{this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');this.onloadend?.();}catch(e){this.onerror?.(e);}}
};
const [, ,input,output,profilesFile]=process.argv;
if(!input||!output)throw Error('Usage: node scripts/r17-export-character.mjs recipe.json output.glb [profiles.json]');
let profiles=LINEAGES;
if(profilesFile){
 const extras=JSON.parse(await readFile(profilesFile,'utf8'));
 profiles={...LINEAGES,...Object.fromEntries(Object.entries(extras).map(([k,v])=>[k,defineCharacterProfile(k,v)]))};
}
const recipe=JSON.parse(await readFile(input,'utf8')),unit=createFoundryCharacter(recipe,{profiles});
try{
 const clips=bakeCharacterClips(unit);
 const binary=await new GLTFExporter().parseAsync(unit.scene,{binary:true,animations:clips});
 await writeFile(output,Buffer.from(binary));
 console.log(JSON.stringify({file:output,seed:unit.recipe.seed,lineage:unit.recipe.lineage,rig:unit.jointCount,clips:clips.map(c=>c.name),bytes:binary.byteLength}));
}finally{unit.dispose();}
