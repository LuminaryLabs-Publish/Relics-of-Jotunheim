import {writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {createCampPlan} from '../src/settlement-kit/camp-plan.js';
import {createStructureKit} from '../src/settlement-kit/architecture-kit.js';
import {createResidentFactory} from '../src/settlement-kit/resident-kit.js';
import {bakeCharacterClips,createFoundryCharacter} from '../src/character-kit/index.js';
import {MAIN_CHARACTER} from '../src/character-kit/main-character.js';
globalThis.FileReader??=class{
 result=null;onloadend=null;onerror=null;
 async readAsArrayBuffer(blob){try{this.result=await blob.arrayBuffer();this.onloadend?.();}catch(e){this.onerror?.(e);}}
};
const dest=process.argv[2]??'artifacts/r20/assets',seed=Number(process.argv[3]??90121);
await mkdir(dest,{recursive:true});
const plan=createCampPlan(seed),files=[];
async function asset(id,scene,animations=[],recipe){
 const buffer=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true,animations}));
 const data=JSON.parse(buffer.subarray(20,20+buffer.readUInt32LE(12)).toString());
 if(!data.meshes?.length||data.animations?.length!==animations.length&&animations.length)throw Error('Incomplete GLB: '+id);
 const file=id+'.glb';await writeFile(dest+'/'+file,buffer);
 files.push({file,sha256:createHash('sha256').update(buffer).digest('hex'),bytes:buffer.length,clips:animations.map(v=>v.name),recipe});
}
for(const spec of plan.sites)await asset(spec.id,createStructureKit(spec));
const createResident=createResidentFactory();
for(const [i,npc] of plan.residents.entries()){
 const unit=createResident(npc,i);try{await asset(npc.id,unit.scene,bakeCharacterClips(unit),unit.recipe);}finally{unit.dispose();}
}
const hero=createFoundryCharacter(MAIN_CHARACTER);
try{await asset('main-character-age-20',hero.scene,bakeCharacterClips(hero),hero.recipe);}finally{hero.dispose();}
await writeFile(dest+'/camp-plan.json',JSON.stringify(plan,null,2)+'\n');
await writeFile(dest+'/manifest.json',JSON.stringify({seed,files},null,2)+'\n');
console.log(files.map(x=>x.file+' '+x.bytes).join('\n'));
