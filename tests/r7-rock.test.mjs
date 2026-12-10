import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeR7Rock,r7RockRecipe,R7_ROCK_COUNT,R7_ROCK_FOOTPRINT} from '../src/r7-rock-kit.js';

const hash=g=>createHash('sha256').update(Buffer.from(g.getAttribute('position').array.buffer)).digest('hex');
function verify(g,lod){
 const p=g.attributes.position,n=g.attributes.normal,a=g.index.array;
 assert.ok(a.length/3<=(lod===0?500:80),'mesh budget');
 assert.ok(a.every(x=>x<p.count));
 assert.ok(p.array.every(Number.isFinite));assert.ok(n.array.every(Number.isFinite));
 assert.ok(Math.abs(g.boundingBox.min.y-R7_ROCK_FOOTPRINT.minY)<1e-6);
 assert.ok(Math.abs(g.boundingBox.max.y-R7_ROCK_FOOTPRINT.maxY)<1e-6);
 for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=1.000001);
 const edges=new Map();
 for(let i=0;i<a.length;i+=3){
  const [h,j,k]=a.subarray(i,i+3),x=p.getX(j)-p.getX(h),y=p.getY(j)-p.getY(h),z=p.getZ(j)-p.getZ(h),
  u=p.getX(k)-p.getX(h),v=p.getY(k)-p.getY(h),w=p.getZ(k)-p.getZ(h);
  assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8,'nondegenerate face');
  for(const [u,v] of [[h,j],[j,k],[k,h]]){
   const key=Math.min(u,v)*p.count+Math.max(u,v), prev=edges.get(key)??[0,0];
   edges.set(key,[prev[0]+1,prev[1]+Math.sign(v-u)]);
  }
 }
 assert.ok([...edges.values()].every(([count,orientation])=>count===2&&orientation===0),'closed, consistently wound mesh');
 assert.equal(p.count-edges.size+a.length/3,2,'one genus-zero connected surface');
}
test('100 rocks: stable recipes, distinct geometry, two closed and bounded LODs',()=>{
 const variants=new Set(), seeds=new Set(), kinds=new Map();
 for(let i=0;i<R7_ROCK_COUNT;i++){
  const near=makeR7Rock(i),far=makeR7Rock(i,1);
  verify(near,0);verify(far,1);
  variants.add(hash(near));seeds.add(near.userData.seed);
  assert.equal(near.userData.seed,far.userData.seed);
  kinds.set(near.userData.family,(kinds.get(near.userData.family)??0)+1);
  near.dispose();far.dispose();
 }
 assert.equal(variants.size,100);assert.equal(seeds.size,100);assert.deepEqual([...kinds.values()],[20,20,20,20,20]);
 for(const index of [0,38,99]){assert.equal(hash(makeR7Rock(index)),hash(makeR7Rock(index)));assert.deepEqual(r7RockRecipe(index),r7RockRecipe(index));}
 assert.throws(()=>makeR7Rock(100),RangeError);
});
