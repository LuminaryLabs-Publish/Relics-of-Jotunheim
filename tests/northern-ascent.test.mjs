import {test} from 'node:test';import assert from 'node:assert/strict';
import {worldFields} from '../public/assets/roj-runtime/assets/northern-terrain/seeded-world-blockout.mjs';
import {valleyTrailX,trailStartZ} from '../public/assets/roj-runtime/assets/northern-terrain/summit-trail-kit.mjs';
test('10,000 seeds have a landward, connected and bounded-grade ascent',()=>{
 for(let i=0;i<10000;i++){
  const w=worldFields((Math.imul(i,2654435761))>>>0),f=w.trail;
  assert.deepEqual(f.points[0],[valleyTrailX(w.seed,trailStartZ),trailStartZ]);
  assert.deepEqual(f.points.at(-1),w.summit);assert.equal(f.sample(f.length)[1],600);
  assert.ok(f.length>2350&&f.length<3300);
  for(let j=0;j<f.length-10;j+=10){
   const [x,y,z]=f.sample(j),q=f.nearest(x,z),next=f.sample(j+10);
   assert.ok(q.offset<1e-7&&x<w.coast(-z)-65&&x>600);
   assert.ok((next[1]-y)/10<.36);
  }
 }
});
