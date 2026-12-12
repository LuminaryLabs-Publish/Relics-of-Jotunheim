import {THREE as T} from './factory.mjs';
import {mountMouthKit} from './mouth-kit.mjs';
import {makeSerpentAxial} from './axial-r49.mjs';
import {makeSurfaceJoin} from './surface-join-kit.mjs';
const FANG=/^(UT|LT)-[LR]-\d+$/;
function makeDentitionBatches(head,enabled){
 const teeth=head.children.filter(x=>x.isMesh&&FANG.test(x.name));
 const groups=new Map(),point=new T.Vector3(),nmat=new T.Matrix3();
 for(const tooth of teeth){
  const m=tooth.material,key=[m.color.getHex(),m.roughness,m.metalness,m.side].join(':');
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(tooth);
 }
 const batches=[];
 if(enabled)for(const members of groups.values()){
  let count=0;const idx=[],ranges=[];
  for(const source of members){
   const g=source.geometry,a=g.attributes.position;for(const i of g.index.array)idx.push(count+i);
   ranges.push({source,offset:count,count:a.count});count+=a.count;source.visible=false;
  }
  const g=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(count*3),3),normals=new T.BufferAttribute(new Float32Array(count*3),3);
  positions.setUsage(T.DynamicDrawUsage);normals.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',positions);g.setAttribute('normal',normals);g.setIndex(idx);
  const mesh=new T.Mesh(g,members[0].material);mesh.frustumCulled=false;mesh.name='Dentition · material batch';mesh.userData.cohesionBatch=true;
  head.add(mesh);batches.push({ranges,positions,normals});
 }
 function update(){for(const b of batches)for(const r of b.ranges){
  const m=r.source;m.updateMatrix();const g=m.geometry;
  nmat.getNormalMatrix(m.matrix);
  for(let j=0;j<r.count;j++){
   point.fromBufferAttribute(g.attributes.position,j).applyMatrix4(m.matrix);b.positions.setXYZ(r.offset+j,point.x,point.y,point.z);
   point.fromBufferAttribute(g.attributes.normal,j).applyMatrix3(nmat).normalize();b.normals.setXYZ(r.offset+j,point.x,point.y,point.z);
  }
  b.positions.needsUpdate=b.normals.needsUpdate=true;
 }}
 return {teeth,batchCount:batches.length,update};
}
// This is presentation assembly only. Callers still own collision, time, and the outcome.
export function makeCohesiveSerpent({seed=511,axialSeed=seed,neutral=false,smooth=true,batched=true}={}){
 const root=new T.Group();root.name='World Serpent · assembled P10';
 const oral=mountMouthKit({root,seed,neutral});
 const seamColors=oral.lining.geometry.attributes.color.array.slice(0,48*3);
 const axialSource=makeSerpentAxial(T,{seed:axialSeed,seamColors,shader:!neutral,material:neutral?new T.MeshStandardMaterial({color:0xaab1af,roughness:.9}):undefined});
 if(neutral)for(const child of axialSource.mesh.children)child.material=new T.MeshStandardMaterial({color:0xaab1af,roughness:.9,side:T.DoubleSide});
 root.add(axialSource.mesh);
 const seam=makeSurfaceJoin(T,oral.lining,axialSource.mesh),dentition=makeDentitionBatches(oral.head,batched&&!neutral);
 const axial={...axialSource,pose(options){seam.restore();return axialSource.pose(options);}};
 let toothDirty=true,previous=[];
 function pose(g,w=0){
  if(previous[0]===g&&previous[1]===w)return;
  seam.restore();oral.pose(g,w);previous=[g,w];toothDirty=true;
 }
 function finishFrame(){const mark=smooth?seam.apply():null;if(toothDirty){dentition.update();toothDirty=false;}return mark;}
 function inspect(){return {kit:'world-serpent-cohesion-p10',seed,axialSeed,smooth,batched:dentition.batchCount>0,teeth:dentition.teeth.length,toothBatches:dentition.batchCount,join:seam.inspect(),body:axial.inspect()};}
 root.userData={mouthWidth:100,kit:'world-serpent-cohesion-p10'};
 finishFrame();
 return {...oral,root,axial,pose,finishFrame,inspect,sourceTeeth:dentition.teeth,mouthWidth:100};
}
