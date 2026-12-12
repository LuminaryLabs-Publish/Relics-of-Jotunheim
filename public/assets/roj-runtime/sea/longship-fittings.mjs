import {T} from '../assets/three.module-C0lSiERE.js';

const hardware=g=>{
 const p=g?.parameters;
 return (g?.type==='CylinderGeometry'&&p?.radiusTop===.76&&p.radiusBottom===.76&&p.height===.094)
    ||(g?.type==='SphereGeometry'&&p?.radius===.18&&p.widthSegments===9&&p.heightSegments===6);
};
function sameAttribute(a,b){
 if(!a||!b||!a.array||!b.array||a.array.constructor!==b.array.constructor||a.array.length!==b.array.length||
    a.itemSize!==b.itemSize||a.normalized!==b.normalized||
    a.isInterleavedBufferAttribute||b.isInterleavedBufferAttribute)return false;
 return a.array.every((v,i)=>Object.is(v,b.array[i]));
}
function sameGeometry(a,b){
 const ka=Object.keys(a.attributes),kb=Object.keys(b.attributes);
 return ka.length===kb.length&&ka.every(k=>sameAttribute(a.attributes[k],b.attributes[k]))&&sameAttribute(a.index,b.index)&&
        JSON.stringify(a.groups)===JSON.stringify(b.groups);
}
const geometryAttributes=g=>[g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()].filter(Boolean);
const bufferOf=a=>a.array?.buffer??a.data?.array?.buffer;
function disposeReplacedGeometry(ownerRoot,ship,replaced){
 // Only the mounted coastal scenario opts in. Never dispose from a detached
 // preview or an unknown owner. Invisible meshes count as real owners too.
 if(!replaced.size||!ownerRoot?.isScene)return;
 let cursor=ship;while(cursor&&cursor!==ownerRoot)cursor=cursor.parent;
 if(cursor!==ownerRoot)return;
 const liveGeometries=new Set(),liveAttributes=new Set(),liveBuffers=new Set();
 ownerRoot.traverse(o=>{if(o.geometry?.isBufferGeometry)liveGeometries.add(o.geometry)});
 for(const g of liveGeometries)for(const a of geometryAttributes(g)){
  liveAttributes.add(a);if(a.data)liveAttributes.add(a.data);
  const storage=bufferOf(a);if(storage)liveBuffers.add(storage);
 }
 for(const g of replaced){
  if(liveGeometries.has(g)||geometryAttributes(g).some(a=>liveAttributes.has(a)||(a.data&&liveAttributes.has(a.data))||liveBuffers.has(bufferOf(a))))continue;
  // Fire the normal renderer disposal event only for unreferenced duplicates.
  g.dispose();
 }
}
export function buildLongshipFittingBatches(root,ownerRoot=null){
 const groups=new Map(),result=[],replaced=new Set();
 // Shields and bosses only. Do not touch the primary hull, sails or rigging.
 for(const mesh of root.children){
  const {geometry:g,material:m}=mesh;
  if(mesh.type!=='Mesh'||!mesh.visible||!hardware(g)||!m?.isMaterial||m.transparent||m.alphaTest!==0||
     mesh.children.length||mesh.customDepthMaterial||mesh.customDistanceMaterial||!g.index||
     Object.keys(g.morphAttributes).length||g.drawRange.start!==0||g.drawRange.count!==Infinity)continue;
  mesh.updateMatrix();if(mesh.matrix.determinant()<=0)continue;
  const key=JSON.stringify([g.type,g.parameters,m.id,mesh.layers.mask,mesh.renderOrder,mesh.frustumCulled,mesh.castShadow,mesh.receiveShadow]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(mesh);
 }
 for(const row of groups.values()){
  const first=row[0],g=first.geometry;
  if(row.length<2||!row.every(m=>sameGeometry(g,m.geometry)))continue;
  const batch=new T.InstancedMesh(g,first.material,row.length);
  batch.name='Longship deck: '+(g.type==='SphereGeometry'?'shared shield bosses':'shared shields');
  batch.renderOrder=first.renderOrder;batch.layers.mask=first.layers.mask;batch.frustumCulled=first.frustumCulled;
  batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
  for(let i=0;i<row.length;i++){
   const m=row[i];
   batch.setMatrixAt(i,m.matrix);
   // Keep original objects as the per-fitting bounds proxies; their vertex
   // buffers are truly identical, so share rather than retain duplicate arrays.
   if(m.geometry!==g){replaced.add(m.geometry);m.geometry=g;}
  }
  batch.instanceMatrix.needsUpdate=true;
  batch.computeBoundingSphere();
  // The individual original meshes already supply the exact physical bounds.
  // The GPU batch does not enlarge that envelope.
  batch.boundingBox=new T.Box3();
  batch.visible=false;root.add(batch);result.push({batch,members:row});
 }
 disposeReplacedGeometry(ownerRoot,root,replaced);
 return result;
}
export function showLongshipFittingBatches(batches,on){
 for(const {batch,members} of batches){batch.visible=on;for(const m of members)m.visible=!on;}
}
