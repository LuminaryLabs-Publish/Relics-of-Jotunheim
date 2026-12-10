import { makeSpruce, stages, rootFlex, windStep, spruceMaterial } from '../src/spruce-kit.js';
import { createHash } from 'node:crypto';
import { writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
export const seeds=[3083,8317,4149];
const sha=(x)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function snapshot(t){
 return {stats:t.stats,geometry:Object.fromEntries(Object.entries(t.parts).map(([k,g])=>[k,g&&sha([Array.from(g.attributes.position.array),Array.from(g.attributes.color.array),Array.from(g.index.array)])]))};
}
const check=t=>{
 for(const g of Object.values(t.parts).filter(Boolean)){
  assert.ok(g.attributes.position.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));
  const p=g.attributes.position,a=g.index.array,edge=new Map();
  for(let i=0;i<a.length;i+=3){
   let [l,m,n]=a.slice(i,i+3);assert.ok(l<p.count&&m<p.count&&n<p.count);
   const ux=p.getX(m)-p.getX(l),uy=p.getY(m)-p.getY(l),uz=p.getZ(m)-p.getZ(l);
   const vx=p.getX(n)-p.getX(l),vy=p.getY(n)-p.getY(l),vz=p.getZ(n)-p.getZ(l);
   assert.ok(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>1e-8);
   for(const [x,y] of [[l,m],[m,n],[n,l]]){let e=Math.min(x,y)+':'+Math.max(x,y);edge.set(e,(edge.get(e)??0)+1);}
  }
  if(g===t.parts.bark)assert.ok([...edge.values()].every(n=>n===2),'unclosed bark geometry');
 }
};
export function buildFactory(){
 const receipts=[];let previous=null;
 for(let stage=1;stage<=10;stage++){
  const test=makeSpruce(seeds[0],{stage}),s=test.stats;check(test);
  const previousDigest=previous?sha(previous):null,out=snapshot(test),digest=sha(out);
  assert.notEqual(digest,previousDigest,'pass should modify the result');previous=out;
  const labels=['tapered finite trunk geometry with footing','at least 25 branches around a central leader',
   'curved branches change the bark relative to pass 2','individual needle blades appear',
   'omit some branches without emptying crown','current-season tips and old-needle colors distinct',
   'bark uses the shared PBR service; needle remains dielectric','snow is an independent mesh',
   'root displacement is zero and tip flex is positive','near/far meshes and bounded damped gusts'];
  if(stage===1){assert.ok(s.yMin<0&&test.parts.bark.boundingBox.max.y>3);}
  if(stage===2)assert.ok(s.branches>=25);
  if(stage===3)assert.notEqual(out.geometry.bark,receipts[1].geometry.bark);
  if(stage===4)assert.ok(s.needles>1300);
  if(stage===5)assert.ok(s.omitted>0&&s.needles>1000);
  if(stage===6)assert.ok(s.growthTips>100&&out.geometry.needles!==receipts[4].geometry.needles);
  if(stage===7){
   const u={air:{value:0},time:{value:0}};assert.equal(spruceMaterial('bark',test,u).userData.triplanar,true);
   assert.equal(spruceMaterial('needles',test,u).metalness,0);
  }
  if(stage===8)assert.ok(s.patches>15&&test.parts.snow);
  if(stage===9){assert.equal(rootFlex(-.14,test.H),0);assert.equal(rootFlex(0,test.H),0);assert.equal(rootFlex(test.H,test.H),1);}
  if(stage===10){
   const lod=makeSpruce(seeds[0],{stage,lod:1});check(lod);
   const sum=x=>Object.values(x.stats.triangles).reduce((a,b)=>a+b,0);
   assert.ok(sum(lod)<sum(test)*.65);
   let field={bending:0},peak=0;
   for(let i=0;i<600;i++){
    let next=windStep(field,1/60,i/60);assert.ok(Math.abs(next.bending-field.bending)<.01);peak=Math.max(next.bending,peak);field=next;
   }
   assert.ok(peak>.025&&peak<.127);
  }
  receipts.push({stage,intent:stages[stage-1],test:labels[stage-1],digest,geometry:out.geometry,stats:s,passed:true});
 }
 const variants=seeds.map(seed=>{
  const near=makeSpruce(seed),far=makeSpruce(seed,{lod:1});check(near);check(far);
  assert.deepEqual(snapshot(near),snapshot(makeSpruce(seed)));
  return {seed,near:near.stats,far:far.stats,hash:sha(snapshot(near))};
 });
 assert.equal(new Set(variants.map(x=>x.hash)).size,seeds.length);
 const sources=['https://www.arboretum.purdue.edu/explorer/plants/469/','https://ohiodnr.gov/discover-and-learn/plants-trees/needle-like-leaves/norway-spruce-picea-abies','https://ext.vt.edu/content/pubs_ext_vt_edu/en/HORT/HORT-20/HORT-20.html'];
 return {factory:'spruce',receipts,variants,sources};
}
const out=buildFactory();mkdirSync('artifacts/spruce',{recursive:true});writeFileSync('artifacts/spruce/factory.json',JSON.stringify(out,null,2)+'\n');
console.log(JSON.stringify({testStages:out.receipts.length,variants:out.variants.map(x=>({seed:x.seed,near:x.near.triangles,far:x.far.triangles}))},null,2));
