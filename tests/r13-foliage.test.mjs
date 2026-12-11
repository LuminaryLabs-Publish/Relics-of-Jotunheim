import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {mountBatchedFoliage,preserveFoliageSlots} from '../src/r11-foliage-kit.js';
import {thicketMaterial} from '../src/thicket-mesh-kit.js';
test('retain visible transforms across neighboring tile changes',()=>{
 const a={},b={},c={},d={},e={};
 assert.deepEqual(preserveFoliageSlots([e,b,d,c],[{userData:{foliageRows:[a,b,c,d]}}]),[e,b,c,d]);
 const layout=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'))['hymirs-hall'];
 const rows=[...layout.trees,...layout.shrubs],mat=thicketMaterial(),root=new T.Group();
 const baseline=mountBatchedFoliage(root,rows,mat,5,{stableSlots:false});
 const result=mountBatchedFoliage(root,rows,mat);
 const vector=new T.Matrix4();
 const transforms=g=>g.children.flatMap(m=>Array.from({length:m.count},(_,i)=>{m.getMatrixAt(i,vector);return vector.elements.join(':');})).sort();
 for(const [x,z] of [[0,0],[1,-11],[2,-18],[4,-29],[9,-37],[11,-45],[9,-33],[6,-22]]){
  baseline.view(x,z);result.view(x,z);assert.deepEqual(result.stats.tiers,baseline.stats.tiers);
  assert.equal(result.stats.submittedTriangles,baseline.stats.submittedTriangles);
  assert.deepEqual(transforms(root.children[0]),transforms(root.children[1]));
 }
 assert.ok(result.stats.writesTotal<baseline.stats.writesTotal*.8);
 console.log('R13 stable foliage writes',baseline.stats.writesTotal,'→',result.stats.writesTotal,'; pages',baseline.stats.uploadsTotal,'→',result.stats.uploadsTotal);
 baseline.dispose();result.dispose();mat.dispose();
});
