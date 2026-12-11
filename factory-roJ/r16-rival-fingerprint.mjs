// Compare resolved shipped meshes, articulated transforms and PBR values.
import {createHash} from 'node:crypto';
const bytes=array=>Buffer.from(array.buffer,array.byteOffset,array.byteLength);
const geometryHashes=new WeakMap();
function geomHash(geo){
 if(!geometryHashes.has(geo)){
  const hash=createHash('sha256');
  for(const key of Object.keys(geo.attributes).sort()){
   const a=geo.attributes[key];hash.update(key);hash.update(bytes(a.array));
  }
  if(geo.index)hash.update(bytes(geo.index.array));
  geometryHashes.set(geo,hash.digest('hex'));
 }
 return geometryHashes.get(geo);
}
export function fingerprintRival(model){
 model.group.updateMatrixWorld(true);
 const rows=[];
 model.group.traverse(n=>{
  const local=n.matrix.elements;
  if(!n.isMesh){rows.push([n.name,...local]);return;}
  const m=n.material;
  rows.push([n.name,...local,geomHash(n.geometry),...m.color.toArray(),m.roughness,m.metalness,...m.emissive.toArray(),m.emissiveIntensity,n.castShadow,n.receiveShadow]);
 });
 return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
