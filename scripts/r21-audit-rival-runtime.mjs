import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {enemyCatalog,resolveEnemyRecipe} from '../src/r13-enemy-catalog.js';
import {createR13EnemyModel} from '../src/r13-enemy-model.js';
import {fingerprintRival} from '../factory-roJ/r16-rival-fingerprint.mjs';
const raw=n=>Buffer.from(n.buffer,n.byteOffset,n.byteLength);
const item=model=>{
 model.group.updateMatrixWorld(true);
 const rows=[];
 model.group.traverse(n=>{
  const base=[n.name,...n.matrix.elements];
  if(n.isMesh){
   const hash=createHash('sha256');
   for(const key of Object.keys(n.geometry.attributes).sort()){hash.update(key);hash.update(raw(n.geometry.attributes[key].array));}
   if(n.geometry.index)hash.update(raw(n.geometry.index.array));
   base.push(hash.digest('hex'),...n.material.color.toArray(),n.material.roughness,n.material.metalness,...n.material.emissive.toArray(),n.material.emissiveIntensity,n.castShadow,n.receiveShadow);
  }
  rows.push(base);
 });
 return {raw:fingerprintRival(model),rows};
};
const r=[];for(const row of enemyCatalog.filter(r=>r.id!=='brine-crawler')){
 const m=createR13EnemyModel(resolveEnemyRecipe(row.id,131313));
 const idle=item(m);m.update({time:1.4,speed:2.4,phase:'strike',phaseProgress:.47,dt:.026});
 const strike=item(m);
 r.push({id:row.id,idle,strike});m.dispose();
}
writeFileSync(process.argv[2],JSON.stringify({version:process.version,rows:r}));
