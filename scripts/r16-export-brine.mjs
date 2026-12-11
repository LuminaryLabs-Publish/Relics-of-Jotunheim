import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Matrix4,Vector3,Quaternion } from 'three';
import {applyBrineVertex,brineRecipe,brineMap} from '../src/r16-brine-variant.js';
export function splitGlb(bytes){
 const n=bytes.readUInt32LE(12);
 if(bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.toString('ascii',16,20)!=='JSON')throw Error('Expected glTF 2.0 GLB');
 if(bytes.toString('ascii',n+24,n+28)!=='BIN\0')throw Error('Expected binary chunk');
 return {json:JSON.parse(bytes.toString('utf8',20,20+n)),bin:bytes.subarray(28+n)};
}
function view(doc,bin,i){
 const a=doc.accessors[i],b=doc.bufferViews[a.bufferView],components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
 const size={5121:1,5123:2,5125:4,5126:4}[a.componentType],offset=(b.byteOffset??0)+(a.byteOffset??0),step=b.byteStride??components*size;
 const get=a.componentType===5126?'readFloatLE':a.componentType===5125?'readUInt32LE':a.componentType===5123?'readUInt16LE':'readUInt8';
 return {meta:a,n:a.count,read:k=>Array.from({length:components},(_,j)=>bin[get](offset+k*step+j*size)),
  write(k,value){if(a.componentType!==5126)throw Error('Expected float channel');for(let j=0;j<components;j++)bin.writeFloatLE(value[j],offset+k*step+j*size);}};
}
export function sourceParts(doc,bin){
 return doc.meshes.map(m=>{const p=m.primitives[0],a=p.attributes;return {p:view(doc,bin,a.POSITION),normal:view(doc,bin,a.NORMAL),indices:view(doc,bin,p.indices),weights:view(doc,bin,a.WEIGHTS_0),joint:view(doc,bin,a.JOINTS_0),tangent:a.TANGENT===undefined?null:view(doc,bin,a.TANGENT)};});
}
export function encodeGlb(doc,bin){
 const raw=Buffer.from(JSON.stringify(doc)),nb=(raw.length+3)&~3;
 const out=Buffer.alloc(28+nb+bin.length);
 out.write('glTF');out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);
 out.writeUInt32LE(nb,12);out.write('JSON',16);out.fill(32,20,20+nb);raw.copy(out,20);
 out.writeUInt32LE(bin.length,20+nb);out.write('BIN\0',24+nb);bin.copy(out,28+nb);
 return out;
}
export function buildBrineGlb(bytes,seed){
 const r=brineRecipe(seed);if(!r)return bytes;
 const {json:doc,bin:source}=splitGlb(bytes),bin=Buffer.from(source);
 for(const {p,normal,tangent} of sourceParts(doc,bin)){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.n;i++){
   const v=applyBrineVertex(r,p.read(i),normal.read(i),tangent?.read(i));p.write(i,v.p);normal.write(i,v.n);tangent?.write(i,v.t);
   for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v.p[k]);hi[k]=Math.max(hi[k],v.p[k]);}
  }
  p.meta.min=lo;p.meta.max=hi;
 }
 const transl=n=>new Vector3().fromArray(n.translation??[0,0,0]),rot=n=>new Quaternion().fromArray(n.rotation??[0,0,0,1]),scale=n=>new Vector3().fromArray(n.scale??[1,1,1]);
 const parents=new Map(doc.nodes.flatMap((n,i)=>(n.children??[]).map(j=>[j,i])));
 const world=(i,cache)=>{if(cache.has(i))return cache.get(i);
  const node=doc.nodes[i],m=new Matrix4().compose(transl(node),rot(node),scale(node));
  if(parents.has(i))m.premultiply(world(parents.get(i),cache));cache.set(i,m);return m;};
 const old=new Map(),sk=doc.skins[0],set=new Set(sk.joints);
 const target=new Map(sk.joints.map(i=>[i,new Vector3(...brineMap(r,...new Vector3().setFromMatrixPosition(world(i,old)).toArray()).slice(0,3))]));
 const next=new Map(),rec=i=>{
  if(next.has(i))return next.get(i);
  const p=parents.has(i)?rec(parents.get(i)):new Matrix4();
  const n=doc.nodes[i];
  if(set.has(i))n.translation=target.get(i).clone().applyMatrix4(p.clone().invert()).toArray();
  const m=new Matrix4().compose(transl(n),rot(n),scale(n)).premultiply(p);next.set(i,m);return m;
 };
 const inv=view(doc,bin,sk.inverseBindMatrices);
 sk.joints.forEach((i,k)=>inv.write(k,rec(i).clone().invert().toArray()));
 const q=Math.min(1,Math.max(.22,1+r.roughness));
 for(const m of doc.materials){
  const p=m.pbrMetallicRoughness??={};
  const clamp=v=>Math.min(1,Math.max(0,v));
  if(p.baseColorTexture){const h=r.undertone,l=r.pigment;p.baseColorFactor=[clamp(.93+l+h),clamp(.93+l*.56-h*.2),clamp(.93+l*.39-h*.85),1];p.roughnessFactor=q;}
  else p.roughnessFactor=Math.min(1,Math.max(.22,(p.roughnessFactor??1)+r.roughness));
 }
 doc.extras={...(doc.extras??{}),r16BrineRecipe:r};
 return encodeGlb(doc,bin);
}
if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
 const [, ,raw,out='brine-crawler-variant.glb']=process.argv;
 if(!/^[1-9][0-9]*$/.test(raw??'')||!brineRecipe(Number(raw)))throw Error('Usage: node scripts/r16-export-brine.mjs <integer seed 1–4294967295> <output.glb>');
 await writeFile(out,buildBrineGlb(await readFile(new URL('../public/expedition/r15/brine-crawler.glb',import.meta.url)),Number(raw)));
}
