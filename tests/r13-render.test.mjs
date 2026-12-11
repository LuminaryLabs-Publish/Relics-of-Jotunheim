import test from 'node:test';
import assert from 'node:assert/strict';
import {r13ResolvePolicy,createR13FrameRenderer} from '../src/r13-render.js';
test('scene resolve has explicit cost tiers and can be disabled without allocating a framebuffer',()=>{
 const low=r13ResolvePolicy('low'),mid=r13ResolvePolicy('balanced'),high=r13ResolvePolicy('high');
 assert.ok(low.edge>mid.edge&&mid.edge>high.edge);
 assert.ok(low.span<mid.span&&mid.span<high.span);
 assert.deepEqual(r13ResolvePolicy('unsupported'),mid);
 const frame=createR13FrameRenderer(null,null,{mode:'off'});let calls=0;
 frame.render(()=>calls++);
 assert.equal(calls,1);assert.deepEqual(frame.stats(),{mode:'off',postPasses:0});
});
