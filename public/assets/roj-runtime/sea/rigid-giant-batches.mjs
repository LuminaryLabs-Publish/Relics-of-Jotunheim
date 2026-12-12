import {T} from '../assets/three.module-C0lSiERE.js';

// Same direct parent, same opaque material, same draw state. Skinned parts
// and boot sampling keep individual meshes. This runs once on the coast.
export function batchRigidGiant(root){
 const parents=[];root.traverse(o=>{if(o.children.length>1)parents.push(o)});
 const batches=[];
 for(const parent of parents){
  const groups=new Map();
  for(const mesh of parent.children){
   const {geometry:g,material:m}=mesh;
   if(mesh.type!=='Mesh'||!mesh.visible||mesh.children.length||mesh.name==='Heel and forefoot'||
      !g?.index||!m?.isMaterial||m.transparent||m.alphaTest!==0||g.groups.length||
      mesh.customDepthMaterial||mesh.customDistanceMaterial||Object.keys(g.morphAttributes).length||
      g.drawRange.start!==0||g.drawRange.count!==Infinity)continue;
   const position=g.getAttribute('position');
   if(!position)continue;
   const keys=Object.keys(g.attributes).sort();
   // Attribute alignment/format must be exact; do not reinterpret normalized or packed data.
   if(!keys.every(k=>{const a=g.attributes[k];return a.array instanceof Float32Array&&a.count===position.count&&!a.normalized&&!a.isInterleavedBufferAttribute&&!a.isInstancedBufferAttribute}))continue;
   mesh.updateMatrix();
   if(mesh.matrix.determinant()<=0)continue;
   const key=JSON.stringify([m.id,mesh.layers.mask,mesh.renderOrder,mesh.frustumCulled,mesh.castShadow,mesh.receiveShadow,keys.map(k=>[k,g.attributes[k].itemSize])]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(mesh);
  }
  for(const row of groups.values()){
   if(row.length<2)continue;
   const orig=row[0],keys=Object.keys(orig.geometry.attributes);
   const verts=row.reduce((s,m)=>s+m.geometry.attributes.position.count,0),idx=row.reduce((s,m)=>s+m.geometry.index.count,0);
   const output=new T.BufferGeometry(),a=new Map(),ix=verts>65535?new Uint32Array(idx):new Uint16Array(idx);
   for(const k of keys)a.set(k,new Float32Array(verts*orig.geometry.attributes[k].itemSize));
   let vertex=0,index=0;
   for(const mesh of row){
    const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix);
    for(const k of keys){const v=geo.attributes[k];a.get(k).set(v.array,vertex*v.itemSize)}
    for(let i=0;i<geo.index.count;i++)ix[index++]=geo.index.getX(i)+vertex;
    vertex+=geo.attributes.position.count;geo.dispose();
   }
   for(const k of keys)output.setAttribute(k,new T.BufferAttribute(a.get(k),orig.geometry.attributes[k].itemSize));
   output.setIndex(new T.BufferAttribute(ix,1));output.computeBoundingBox();output.computeBoundingSphere();
   const batch=new T.Mesh(output,orig.material);batch.name='Coastal rigid draw: '+row.map(m=>m.name).join(', ');
   batch.renderOrder=orig.renderOrder;batch.layers.mask=orig.layers.mask;batch.frustumCulled=orig.frustumCulled;
   batch.castShadow=orig.castShadow;batch.receiveShadow=orig.receiveShadow;
   // Object-level empty envelope excludes the duplicate display mesh from
   // Box3.setFromObject's collision bounds. The actual geometry retains its
   // own envelope and sphere for ray tests and normal render culling.
   batch.boundingBox=new T.Box3();
   for(const mesh of row)mesh.visible=false;
   parent.add(batch);batches.push({batch,members:row});
  }
 }
 return batches;
}
