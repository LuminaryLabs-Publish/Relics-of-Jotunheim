import {T as THREE} from './three.module-C0lSiERE.js';
const {BufferGeometry,Float32BufferAttribute,Mesh,Group}=THREE;

function compatible(node) {
 const m=node.material,g=node.geometry;
 if(!node.isMesh||!node.visible||node.isInstancedMesh||node.isSkinnedMesh||node.morphTargetInfluences||
    !g?.attributes.position||Array.isArray(m)||!(m?.isMeshStandardMaterial||m?.isMeshBasicMaterial)||
    m.transparent||m.alphaTest||m.clippingPlanes?.length||!node.frustumCulled||
    !Object.keys(g.attributes).every(k=>['position','normal','uv','uv1','color','tangent'].includes(k))||
    Object.values(g.morphAttributes??{}).some(a=>a?.length))return false;
 const count=g.index?.count??g.attributes.position.count;
 if(g.drawRange.start!==0||g.drawRange.count<count||!count||count%3)return false;
 return Object.values(g.attributes).every(a=>a.array instanceof Float32Array&&!a.normalized&&!a.isInterleavedBufferAttribute&&a.count===g.attributes.position.count);
}

// Known static scene only. Keep source meshes visible when a group cannot merge,
// and keep their transforms so collision/pick/debug code can inspect the source.
export function batchOpaqueStatics({parent,sources,origin,label}) {
 const batch=new Group();batch.name=label;batch.position.set(...origin);
 parent.add(batch);parent.updateWorldMatrix(true,true);
 const inverse=batch.matrixWorld.clone().invert(),byMaterial=new Map(),out=[];
 const stats={sources:0,batches:0,triangles:0,retained:0};
 for(const n of sources) {
  if(!compatible(n)){stats.retained++;continue;}
  const transform=inverse.clone().multiply(n.matrixWorld);
  if(!(transform.determinant()>0)){stats.retained++;continue;}
  const schema=Object.keys(n.geometry.attributes).sort().map(k=>[k,n.geometry.attributes[k].itemSize]);
  const key=JSON.stringify([schema,n.castShadow,n.receiveShadow,n.layers.mask,n.renderOrder]);
  const groups=byMaterial.get(n.material)??new Map();byMaterial.set(n.material,groups);
  const d=groups.get(key)??{schema,source:[]};groups.set(key,d);d.source.push({n,transform});
 }
 for(const [material,groups] of byMaterial)for(const d of groups.values()){
  if(d.source.length<2){stats.retained+=d.source.length;continue;}
  const dest=new BufferGeometry(),arrays=new Map(d.schema.map(([k])=>[k,[]])),indices=[];
  let offset=0;
  for(const {n,transform} of d.source) {
   // The native geometry method applies the inverse-transpose normal transform
   // for mirrored/nonuniform scale; reflected transforms stay in the source path.
   const g=n.geometry.clone().applyMatrix4(transform);
   for(const [k,a] of arrays)for(const v of g.attributes[k].array)a.push(v);
   if(g.index){for(const index of g.index.array)indices.push(offset+index);}
   else for(let j=0;j<g.attributes.position.count;j++)indices.push(offset+j);
   offset+=g.attributes.position.count;g.dispose();
  }
  for(const [k,size] of d.schema)dest.setAttribute(k,new Float32BufferAttribute(arrays.get(k),size));
  dest.setIndex(indices);dest.computeBoundingBox();dest.computeBoundingSphere();
  const first=d.source[0].n,m=new Mesh(dest,material);
  m.name=label+' / opaque';
  m.castShadow=first.castShadow;m.receiveShadow=first.receiveShadow;
  m.layers.mask=first.layers.mask;m.renderOrder=first.renderOrder;
  batch.add(m);out.push(m);
  for(const {n} of d.source)n.visible=false;
  stats.sources+=d.source.length;stats.batches++;stats.triangles+=indices.length/3;
 }
 batch.userData.r59Batch={...stats};
 return {stats,destroy(){for(const m of out)m.geometry.dispose();batch.removeFromParent();}};
}
