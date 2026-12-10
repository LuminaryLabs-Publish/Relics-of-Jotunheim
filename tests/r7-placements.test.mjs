import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {surface,trailDistance} from '../factory-roJ/expedition-kits.mjs';
import {groundSite} from '../src/placement-kit.js';
import {makeR7Rock} from '../src/r7-rock-kit.js';
import {makeR7Totem} from '../src/r7-totem-kit.js';
import {makeR7Mountain} from '../src/r7-mountain-kit.js';
import {makeSpruce} from '../src/spruce-kit.js';
const content=JSON.parse(readFileSync('public/expedition/content.json')),plan=JSON.parse(readFileSync('public/expedition/r7-placements.json'));
const radial=g=>{const b=g.attributes.position;let radius=0;for(let i=0;i<b.count;i++)radius=Math.max(radius,Math.hypot(b.getX(i),b.getZ(i)));return radius;};
test('400 distinct variants fit their exact in-game region placements',()=>{
 const distinct={spruce:new Set(),rock:new Set(),totem:new Set(),mountain:new Set()};
 for(const r of content.regions){
  const rows=plan.regions[r.id],G=(x,z)=>surface(r.terrain,x,z),occupied=[...r.props];
  for(const kind of ['spruce','rock','totem','mountain'])for(const p of rows[kind]){
   assert.ok(!distinct[kind].has(p.variant));distinct[kind].add(p.variant);
   if(kind==='mountain'){
    const g=makeR7Mountain(p.variant,{lod:1});g.computeBoundingBox();
    assert.ok(g.boundingBox.min.y*p.sy+p.y<0);
    assert.ok(g.boundingBox.max.y*p.sy+p.y>7);
    // Rays from the central route look at the skyline beyond meaningful landmarks.
    assert.ok(r.sites.every(s=>Math.hypot(p.x-s.x,p.z-s.z)>radial(g)*Math.max(p.sx,p.sz)+5));
    g.dispose();continue;
   }
   assert.ok(groundSite(p,r,{G,trailDistance,occupied}));
   occupied.push(p);assert.ok(p.y<G(p.x,p.z));
   if(kind==='spruce'){
    const trees=[0,1].map(lod=>makeSpruce(p.asset.seed,{lod,controls:p.asset.controls}));
    const radius=Math.max(...trees.map(t=>t.stats.maxRadius));
    const squeeze=Math.min(1,1.045/radius);
    assert.ok(p.scale*(radius*squeeze+Math.hypot(.126,.126*.48))<=p.radius);
    assert.ok(trees.every(t=>t.stats.yMin*p.scale+p.y<G(p.x,p.z)));
    trees.forEach(t=>Object.values(t.parts).filter(Boolean).forEach(g=>g.dispose()));
   }else for(const l of [0,1]){
    const g=kind==='rock'?makeR7Rock(p.variant,l):makeR7Totem(p.variant,{lod:l});
    g.computeBoundingBox();
    assert.ok(radial(g)*p.scale<p.radius);
    assert.ok(g.boundingBox.min.y*p.scale+p.y<G(p.x,p.z));
    assert.ok(g.boundingBox.max.y*p.scale+p.y>G(p.x,p.z)+.35);
    g.dispose();
   }
  }
 }
 assert.deepEqual(Object.values(distinct).map(d=>d.size),[100,100,100,100]);
});
