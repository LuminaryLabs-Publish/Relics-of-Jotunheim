import {test} from 'node:test';
import assert from 'node:assert/strict';
import {r7SpruceSeeds,reviewSeeds} from '../src/kit-noise.js';
import {makeSpruce} from '../src/spruce-kit.js';
import {barkMaterial} from '../src/spruce-pbr-kit.js';
test('all 100 new spruce seeds have a single oriented, closed wood surface at each LOD',()=>{
 let max=[0,0],hy=[0,0];
 const samples=r7SpruceSeeds();assert.equal(new Set([...samples,...reviewSeeds()].map(v=>v.seed)).size,200);
 for(const s of samples)for(const lod of [0,1]){
  const t=makeSpruce(s.seed,{lod,controls:s.controls}),b=t.parts.bark,p=b.attributes.position,
    edges=new Map(),parent=Array.from({length:p.count},(_,i)=>i);
  const root=(x)=>{while(x!==parent[x]){x=parent[x]=parent[parent[x]];}return x;};
  for(let i=0;i<b.index.count;i+=3){
   const a=b.index.array[i],c=b.index.array[i+1],d=b.index.array[i+2];
   assert.equal(new Set([a,c,d]).size,3);
   parent[root(c)]=root(a);parent[root(d)]=root(a);
   for(const [j,k] of [[a,c],[c,d],[d,a]]){const token=Math.min(j,k)*p.count+Math.max(j,k),bin=edges.get(token)??[0,0];bin[0]++;bin[1]+=j<k?1:-1;edges.set(token,bin);}
  }
  assert.equal(new Set(parent.map((_,i)=>root(i))).size,1);
  assert.ok([...edges.values()].every(([n,d])=>n===2&&d===0));
  assert.equal(t.stats.trunkWelds,t.stats.branches);assert.ok(t.stats.twigWelds>30);
  assert.ok(b.attributes.woodFiber.array.every(Number.isFinite));
  for(const g of Object.values(t.parts).filter(Boolean)){
   assert.ok(g.attributes.position.array.every(Number.isFinite));
   assert.ok(g.attributes.normal.array.every(Number.isFinite));
   g.dispose();
  }
  const n=Object.values(t.stats.triangles).reduce((a,b)=>a+b,0);
  max[lod]=Math.max(max[lod],n);hy[lod]=Math.max(hy[lod],t.stats.twigWelds);
  assert.ok(n<(lod?11000:40500));
 }
 console.log({maxTriangles:max,maxTwigWelds:hy});
 assert.equal(barkMaterial().metalness,0);
});
