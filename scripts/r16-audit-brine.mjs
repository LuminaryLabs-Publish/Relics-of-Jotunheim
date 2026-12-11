import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { buildBrineGlb,splitGlb,sourceParts } from './r16-export-brine.mjs';
import {brineMap,brineRecipe} from '../src/r16-brine-variant.js';
const base=await readFile('public/expedition/r15/brine-crawler.glb');
const {json:original,bin:ref}=splitGlb(base);
const parts=sourceParts(original,ref);
const body_i=parts.map(p=>p.p.n).indexOf(Math.max(...parts.map(p=>p.p.n)));
const total=parts.reduce((a,e)=>a+e.p.n,0),baseline=parts[body_i];
const hash=b=>createHash('sha256').update(b).digest('hex');
const v3=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((r,v,i)=>r+v*b[i],0);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const hexes=new Set(),formHashes=new Set(),results=[];
assert.equal(buildBrineGlb(base,0),base);
assert.equal(hash(buildBrineGlb(base,42)),hash(buildBrineGlb(base,42)));
const basePositions=Array.from({length:baseline.p.n},(_,k)=>baseline.p.read(k));
const faces=Array.from({length:baseline.indices.n/3},(_,k)=>[0,1,2].map(i=>baseline.indices.read(3*k+i)[0]));
const baseFaces=faces.map(([i,j,k])=>cross(v3(basePositions[j],basePositions[i]),v3(basePositions[k],basePositions[i])));
for(let seed=1;seed<=100;seed++){
 const r=brineRecipe(seed),bytes=buildBrineGlb(base,seed),{json,bin}=splitGlb(bytes),made=sourceParts(json,bin);
 assert.equal(made.length,parts.length);hexes.add(hash(bytes));let minJac=Infinity,worstTri=Infinity,low=Infinity;
 const h=createHash('sha256');
 for(let o=0;o<made.length;o++){
  const A=parts[o],B=made[o];
  assert.equal(B.p.n,A.p.n);assert.equal(B.indices.n,A.indices.n);
  if(o===body_i){
   const box=Array.from({length:B.p.n},(_,k)=>B.p.read(k));
   for(const [k,[i,j,m]] of faces.entries()){
    const tri=cross(v3(box[j],box[i]),v3(box[m],box[i]));const ratio=dot(tri,baseFaces[k])/dot(baseFaces[k],baseFaces[k]);
    worstTri=Math.min(worstTri,ratio);
   }
  }
  for(let i=0;i<B.p.n;i++){
   const pos=B.p.read(i),n=B.normal.read(i),p=A.p.read(i);
   assert.ok(pos.every(Number.isFinite)&&Math.abs(Math.hypot(...n)-1)<.001);
   const a=brineMap(r,...p);
   minJac=Math.min(minJac,a[3]*a[6]*a[8]);low=Math.min(low,pos[1]);
   assert.ok(Math.abs(B.weights.read(i).reduce((sum,w)=>sum+w,0)-1)<.001);
   if(B.tangent){const t=B.tangent.read(i);assert.ok(Math.abs(dot(n,t.slice(0,3)))<.001);}
   h.update(pos.map(v=>v.toFixed(5)).join(','));
  }
 }
 formHashes.add(h.digest('hex'));assert.ok(worstTri>.02,seed+' orientation '+worstTri);
 assert.ok(minJac>.45&&low>=0,seed+' bind '+minJac+' floor '+low);
 assert.equal(json.skins[0].joints.length,18);
 const m=json.materials.find(m=>m.name.startsWith('Tidal hide'));
 assert.ok(m.normalTexture&&m.occlusionTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture);
 results.push({seed,sha256:hash(bytes),minJac,worstTri,low,hideMin:made[body_i].p.meta.min,hideMax:made[body_i].p.meta.max});
}
assert.equal(hexes.size,100);assert.equal(formHashes.size,100);
await mkdir('artifacts/r16',{recursive:true});
await writeFile('artifacts/r16/brine-batch.json',JSON.stringify({pass:true,glbBuilds:100,uniqueGeometry:100,verticesPerModel:total,sourceSkinComponents:1,bodyTriangles:faces.length,sourceSHA:hash(base),results},null,2)+'\n');
console.log('100 actual GLB builds; all distinct geometry; '+total+' vertices/variant. Baseline bytes unchanged.');
