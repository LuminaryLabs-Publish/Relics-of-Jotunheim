import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {octaveNoise,spruceSettings,reviewSeeds} from '../src/kit-noise.js';
import {makeSpruce} from '../src/spruce-kit.js';
const triangles=t=>Object.values(t.stats.triangles).reduce((a,b)=>a+b,0);
const digest=t=>{const sum=createHash('sha256');for(const g of Object.values(t.parts))if(g)for(const a of [g.index,g.attributes.position,g.attributes.color])sum.update(Buffer.from(a.array.buffer));return sum.digest('hex');};
test('octave noise is smooth, repeatable, bounded and frequency sensitive',()=>{
 for(let i=-40;i<=40;i++){
  const a=octaveNoise(31,i*.13,-i*.21,4);
  assert.ok(Math.abs(a)<=1);
  assert.equal(a,octaveNoise(31,i*.13,-i*.21,4));
  assert.ok(Math.abs(a-octaveNoise(31,i*.13+.00001,-i*.21,4))<.002);
 }
 assert.notEqual(octaveNoise(8,.7,1.6,1),octaveNoise(8,.7,1.6,6));
 assert.deepEqual(spruceSettings({octaves:100,shape:-7,snow:NaN}),{octaves:6,shape:0,roughness:.56,snow:.46});
});
test('100 unique seeds and bounded slider values keep geometry valid at both detail levels',()=>{
 const rows=reviewSeeds(), hashes=[];
 assert.equal(new Set(rows.map(r=>r.seed)).size,100);
 for(const {seed,controls} of rows){
  const a=makeSpruce(seed,{stage:10,controls}),b=makeSpruce(seed,{stage:10,controls,lod:1});
  hashes.push(digest(a));
  for(const t of [a,b]){
   assert.equal(t.stats.yMin,-.14);
   assert.ok(t.stats.maxRadius<2);
   for(const g of Object.values(t.parts).filter(Boolean)){
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    assert.ok(g.index.array.every(x=>x<p.count));
    for(let i=0;i<g.index.count;i+=3){
     const at=(n,k)=>p.array[3*g.index.array[i+n]+k];
     const dx=at(1,0)-at(0,0),dy=at(1,1)-at(0,1),dz=at(1,2)-at(0,2);
     const ex=at(2,0)-at(0,0),ey=at(2,1)-at(0,1),ez=at(2,2)-at(0,2);
     assert.ok(Math.hypot(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex)>1e-9);
    }
    g.dispose();
   }
  }
  assert.ok(triangles(a)<33000 && triangles(b)<5600 && triangles(b)<.25*triangles(a));
 }
 assert.equal(new Set(hashes).size,100);
 assert.equal(hashes[0],digest(makeSpruce(rows[0].seed,{stage:10,controls:rows[0].controls})));
 assert.equal(makeSpruce(3083,{stage:10,controls:{snow:0}}).stats.patches,0);
 assert.ok(makeSpruce(3083,{stage:10,controls:{snow:1}}).stats.patches>makeSpruce(3083,{stage:10,controls:{snow:.25}}).stats.patches);
 assert.notEqual(digest(makeSpruce(3083,{stage:10,controls:{shape:1}})),digest(makeSpruce(3083,{stage:10,controls:{shape:0}})));
 assert.notEqual(digest(makeSpruce(3083,{stage:10,controls:{roughness:1}})),digest(makeSpruce(3083,{stage:10,controls:{roughness:0}})));
});
