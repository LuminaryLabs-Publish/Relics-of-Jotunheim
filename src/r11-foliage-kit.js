import * as T from 'three';
import {forestSpruce,shrubGeometry} from './thicket-mesh-kit.js';
import {octaveNoise} from './kit-noise.js';
import {spruceCardBatch} from './r14-spruce-cards.js';

export const foliageProfiles=Object.freeze([
 {cell:32,cap:256,near:40,mid:40,far:155,band:0},
 {cell:32,cap:64,near:40,mid:40,far:155,band:0},
 {cell:16,cap:64,near:25,mid:57,far:155,band:0},
 {cell:16,cap:64,near:25,mid:57,far:155,band:5},
 {cell:16,cap:64,near:25,mid:57,far:155,band:5}
].map((p,i)=>Object.freeze({...p,pass:i+1})));
const recipeCache=new Map(),meshCache=new Map();
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export const foliageProfile=pass=>foliageProfiles[clamp(Math.round(Number(pass)||5),1,5)-1];
export const triangleCount=g=>g.index.count/3;
const radius=kind=>kind==='tree'?1.16:.83;
function recipePair(kind,recipe){
 const key=kind+':'+recipe;
 if(!recipeCache.has(key)){
  const make=kind==='tree'?forestSpruce:shrubGeometry;
  recipeCache.set(key,[make(recipe,false),make(recipe,true)]);
 }
 return recipeCache.get(key);
}
function copyGeometry(g,accept){
 const verts=g.attributes.position,colors=g.attributes.color,indices=g.index.array;
 const p=[],c=[],i=[],remap=new Map();
 function vertex(v){
  if(!remap.has(v)){
   remap.set(v,p.length/3);
   p.push(verts.getX(v),verts.getY(v),verts.getZ(v));
   c.push(colors.getX(v),colors.getY(v),colors.getZ(v));
  }
  return remap.get(v);
 }
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k];
  if(accept(a,colors,verts))i.push(vertex(a),vertex(indices[k+1]),vertex(indices[k+2]));
 }
 return [p,c,i];
}
function middle(near,far,kind,recipe){
 // Keep the close plant's own boughs and stem alignment. The recipe emits connected groups:
 // woody faces share their bark palette; each foliage fan consists of 5 contiguous vertices.
 const wood=new T.Color(['#514239','#5d4434','#615049'][recipe%3]);
 const colors=near.attributes.color,p=near.attributes.position;
 const leafFans=new Map();
 for(let v=0;v<p.count;){
  if(Math.abs(colors.getX(v)-wood.r)<1e-6&&Math.abs(colors.getY(v)-wood.g)<1e-6&&Math.abs(colors.getZ(v)-wood.b)<1e-6){v++;continue;}
  const ordinal=leafFans.size/5;
  // Keep the first fan (attached along the branch) and two alternating side fans.
  // A decimator that follows an unrelated modulus can leave the bough visibly hollow.
  const slot=ordinal%(kind==='tree'?8:10);
  const keep=kind==='tree'?(ordinal>=336||slot===0||slot===3||slot===6):[0,3,6,9].includes(slot);
  for(let w=0;w<5&&v<p.count;w++,v++)leafFans.set(v,keep);
 }
 const [points,colorsOut,faces]=copyGeometry(near,a=>leafFans.get(a)??true);
 const result=new T.BufferGeometry();
 result.setAttribute('position',new T.Float32BufferAttribute(points,3));
 result.setAttribute('color',new T.Float32BufferAttribute(colorsOut,3));
 result.setIndex(faces);result.computeVertexNormals();
 if(faces.length<=far.index.count||faces.length>=near.index.count)throw Error('Invalid foliage LOD budget '+kind+':'+recipe);
 return result;
}
function formGeometry(source,kind,form){
 const g=source.clone(),p=g.attributes.position;
 g.computeBoundingBox();
 const top=g.boundingBox.max.y;
 const scale=kind==='tree'?[.76,.88,1]:[.74,.88,1];
 for(let k=0;k<p.count;k++){
  const y=p.getY(k),x=p.getX(k),z=p.getZ(k);
  const f=clamp(y/Math.max(top,.01),0,1);
  const r=clamp(Math.hypot(x,z)/radius(kind),0,1);
  const w=Math.min(1,scale[form]*(1+(form-1)*.22*(f-.55)));
  // Apply the same continuous space warp to wood and needles so that attached boughs stay attached.
  const rise=(form-1)*(kind==='tree'?.28:.13)*r*r*Math.sin(Math.PI*f);
  p.setXYZ(k,x*w,y+rise,z*w);
 }
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}
export function foliageGeometry(kind,recipe,tier,form=-1){
 const key=[kind,recipe,tier,form].join(':');
 if(!meshCache.has(key)){
  const [near,far]=recipePair(kind,recipe);
  const g=tier===0?near:tier===2?far:middle(near,far,kind,recipe);
  meshCache.set(key,form<0?g:formGeometry(g,kind,form));
 }
 return meshCache.get(key);
}
const mixed=(seed,p,frequency,oct=4)=>octaveNoise(seed,p.x*frequency,p.z*frequency,oct);
export function standTraits(p,pass=5){
 if(pass<5)return {yaw:p.turn,height:1,width:1,leanX:0,leanZ:0,form:-1,tint:null};
 const moist=mixed(5528891,p,.068),shelter=mixed(6313109,p,.044),exposure=mixed(8731911,p,.035);
 const competition=mixed(821371,p,.225,3);
 const mass=clamp(.55+.65*moist+.46*shelter+.30*competition,0,1);
 const height=clamp(.96+.17*shelter+.14*competition+.08*moist,.77,1.13);
 const width=clamp(.94+.13*mass+.09*competition,.81,1.075);
 const heading=1.6+1.6*mixed(1193,p,.024),angle=(p.kind==='tree'?.024:.055)*exposure;
 const shade=.95+.12*moist+.16*competition;
 return {yaw:p.turn,height,width,leanX:Math.cos(heading)*angle,leanZ:Math.sin(heading)*angle,
  form:mass<.42?0:mass<.62?1:2,
  tint:new T.Color().setRGB(shade*(1-.25*moist),shade*(1+.16*moist),shade*(1+.19*moist))};
}
const lean=new T.Quaternion(),angles=new T.Euler(),turn=new T.Quaternion(),up=new T.Vector3(0,1,0);
export function applyFoliagePose(object,p,traits,cx=0,cz=0){
 object.position.set(p.x-cx,p.y,p.z-cz);
 turn.setFromAxisAngle(up,traits.yaw);
 lean.setFromEuler(angles.set(traits.leanX,0,traits.leanZ));
 object.quaternion.copy(lean).multiply(turn);
 const sideways=Math.sin(Math.hypot(traits.leanX,traits.leanZ))*(p.kind==='tree'?4.5:1.65)*traits.height;
 const maxWidth=Math.max(.60,((p.radius??p.scale*(p.kind==='tree'?1.23:.87))/p.scale-sideways)/radius(p.kind));
 const w=Math.min(traits.width,maxWidth)*p.scale;
 object.scale.set(w,traits.height*p.scale,w);
 object.updateMatrix();
 return object.matrix;
}
// LOD tiers use independent enter/leave edges. Fast moves may skip an intermediate state.
export function chooseFoliageTier(d,last,p){
 const want=d<p.near?0:d<p.mid?1:d<p.far?2:3;
 if(last==null||want===last||!p.band)return want;
 const edges=[p.near,p.mid,p.far];
 let result=last;
 while(result<want&&d>edges[result]+p.band)result++;
 while(result>want&&d<edges[result-1]-p.band)result--;
 return result;
}

// Close plants keep their authored forms. At distance consolidate to the
// same recipe geometry and retain stand variation in the instance transform.
export function foliageBatchForm(kind,form,tier,consolidate=true){
 if(!consolidate||tier===0||form<0)return {form,width:1};
 const scale=kind==='tree'?[.76,.88,1]:[.74,.88,1];
 return {form:1,width:scale[form]/scale[1]};
}
export function preserveFoliageSlots(desired,pages){
 const keep=new Set(desired),out=new Array(desired.length),filled=new Set();
 let i=0;
 for(const page of pages)for(const record of page.userData.foliageRows??[]){
  if(i<out.length&&keep.has(record)){out[i]=record;filled.add(record);}
  i++;
 }
 const incoming=desired.filter(row=>!filled.has(row));
 for(let j=0,n=0;j<out.length;j++)if(out[j]===undefined)out[j]=incoming[n++];
 return out;
}
export function mountBatchedFoliage(root,rows,material,pass=5,{consolidate=true,stableSlots=true,cards=null,captureBudget=false}={}){
 const budget=foliageProfile(pass),p=captureBudget?{...budget,near:8,mid:22,far:96,band:3}:budget,cells=new Map(),batches=new Map(),tmp=new T.Object3D();
 for(const row of rows){
  const x=Math.floor(row.x/p.cell),z=Math.floor(row.z/p.cell),id=x+':'+z;
  if(!cells.has(id))cells.set(id,{x:(x+.5)*p.cell,z:(z+.5)*p.cell,rows:[],level:null});
  const traits=standTraits(row,p.pass);
  const matrix=applyFoliagePose(tmp,row,traits).clone();
  const far=foliageBatchForm(row.kind,traits.form,2,consolidate);
  const distanceMatrix=far.width===1?matrix:applyFoliagePose(tmp,row,{...traits,width:traits.width*far.width}).clone();
  cells.get(id).rows.push({row,traits,matrix,distanceMatrix});
 }
 const group=new T.Group();group.name='R11 foliage batches';root.add(group);
 const stats={spruceCards:0,spruceCardTriangles:0,tiles:cells.size,activeNear:0,tiers:[0,0,0],tileTiers:[0,0,0,0],drawBatches:0,submittedTriangles:0,maxPerBatch:0,pageUploads:0,rebuilds:0,uploadsTotal:0,instanceWrites:0,writesTotal:0,cap:p.cap,profile:p.pass};
 function rebuild(){
  const next=new Map(),tiers=[0,0,0],tileTiers=[0,0,0,0];
  for(const cell of cells.values()){
   const tier=cell.level;tileTiers[tier]++;
   if(tier===3)continue;
   for(const record of cell.rows){
    const {row,traits}=record;
    const {form}=foliageBatchForm(row.kind,traits.form,tier,consolidate);
    const card=tier===2&&row.kind==='tree'?spruceCardBatch(cards,row.recipe):null;
    const key=[row.kind,row.recipe,tier,card?'card':form].join(':');
    if(!next.has(key))next.set(key,{geo:card?.geometry??foliageGeometry(row.kind,row.recipe,tier,form),mat:card?.material??material,card:!!card,rows:[],tier});
    next.get(key).rows.push(record);tiers[tier]++;
   }
  }
  let spruceCards=0,spruceCardTriangles=0,drawBatches=0,submittedTriangles=0,maxPerBatch=0,pageUploads=0,instanceWrites=0;
  for(const [key,pages] of batches)if(!next.has(key)){
   // Retire inactive GPU buffers rather than retaining all possible variants.
   for(const mesh of pages){group.remove(mesh);mesh.dispose();}
   batches.delete(key);
  }
  for(const [key,{geo,mat,card,rows:desired,tier}] of next){
   if(!batches.has(key))batches.set(key,[]);
   const pages=batches.get(key),list=stableSlots&&pages.length?preserveFoliageSlots(desired,pages):desired;
   // Pages follow placement cell order, allowing Three's frustum sphere to omit pages.
   for(let k=0,j=0;k<list.length;k+=p.cap,j++){
    if(!pages[j]){
     const mesh=new T.InstancedMesh(geo,mat,p.cap);
     mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.receiveShadow=!card;
     pages.push(mesh);group.add(mesh);
    }
    const mesh=pages[j],count=Math.min(p.cap,list.length-k);
    const before=mesh.userData.foliageRows;
    if(!before||before.length!==count||before.some((record,i)=>record!==list[k+i])){
     mesh.count=count;
     mesh.userData.foliageRows=list.slice(k,k+count);
     let dirty=0;
     for(let i=0;i<count;i++){
      const record=list[k+i];
      if(stableSlots&&record===before?.[i])continue;
      const {matrix,distanceMatrix,traits}=record;mesh.setMatrixAt(i,tier===0?matrix:distanceMatrix);
      if(traits.tint)mesh.setColorAt(i,traits.tint);
      // Three coalesces consecutive dirty ranges and leaves unchanged rows on GPU.
      if(stableSlots&&before){
       mesh.instanceMatrix.addUpdateRange(i*16,16);
       mesh.instanceColor?.addUpdateRange(i*3,3);
      }
      dirty++;
     }
     if(dirty){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;pageUploads++;instanceWrites+=dirty;}
     mesh.computeBoundingSphere();
    }
    drawBatches++;submittedTriangles+=mesh.count*triangleCount(geo);
    if(card){spruceCards+=mesh.count;spruceCardTriangles+=mesh.count*triangleCount(geo);}maxPerBatch=Math.max(maxPerBatch,mesh.count);
   }
   const count=Math.ceil(list.length/p.cap);
   while(pages.length>count){const mesh=pages.pop();group.remove(mesh);mesh.dispose();}
  }
  return {spruceCards,spruceCardTriangles,activeNear:tileTiers[0],tiles:cells.size,tileTiers,tiers,drawBatches,submittedTriangles,maxPerBatch,pageUploads,instanceWrites,cap:p.cap,profile:p.pass};
 }
 return {
  get stats(){return {...stats};},
  view(x,z){
   let changed=false;
   for(const c of cells.values()){
    const tier=chooseFoliageTier(Math.hypot(c.x-x,c.z-z),c.level,p);
    if(tier!==c.level){c.level=tier;changed=true;}
   }
   if(changed){const next=rebuild();stats.rebuilds++;stats.uploadsTotal+=next.pageUploads;stats.writesTotal+=next.instanceWrites;Object.assign(stats,next);}
  },
  dispose(){
   for(const mesh of group.children)mesh.dispose();
   group.clear();batches.clear();root.remove(group);
  }
 };
}
