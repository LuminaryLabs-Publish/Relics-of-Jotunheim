import assert from 'node:assert/strict';import {test} from 'node:test';
import {atmospherePasses,atmosphereRecipe,integrateOpticalColumn} from '../src/r9-atmosphere-kit.js';
test('ten named optics passes change real settings, retain bounded samples, and expose six palettes',()=>{
 assert.equal(atmospherePasses.length,10);
 const rows=Array.from({length:10},(_,p)=>{const {pass,...settings}=atmosphereRecipe(0,p+1);return JSON.stringify(settings);});
 assert.equal(new Set(rows).size,10);
 assert.equal(new Set(Array.from({length:6},(_,i)=>atmosphereRecipe(i).key)).size,6);
 assert.ok(atmosphereRecipe(0,10,'low').scale<atmosphereRecipe(0,10,'high').scale);
 assert.ok(atmosphereRecipe(0,10,'high').steps<=24);
});
test('optical integration conserves scatter+transmission and deep fog reduces transmission',()=>{
 const clear=integrateOpticalColumn(Array(16).fill(.01),2),thick=integrateOpticalColumn(Array(16).fill(.04),2);
 assert.ok(thick.transmit<clear.transmit);
 assert.ok(Math.abs(thick.transmit+thick.scatter-1)<1e-12);
 assert.equal(integrateOpticalColumn([0,-1],-1).transmit,1);
});
