import test from 'node:test';
import assert from 'node:assert/strict';
import {openingPose,OPENING_SECONDS} from '../src/runtime/opening-kit.js';
test('opening has three finite, eased shots; hard cuts are faded',()=>{
 assert.equal(OPENING_SECONDS,20);
 assert.deepEqual([0,6,13].map(t=>openingPose(t).id),['frost-road','hearthward','call-north']);
 for(let t=0;t<=20;t+=.05){
  const f=openingPose(t);assert.ok([...f.eye,...f.look].every(Number.isFinite));
  assert.ok(f.fade>=0&&f.fade<=1);
 }
 assert.ok(openingPose(6).fade>.9);assert.ok(openingPose(3).fade<.01);
});
