import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {surface,trailDistance} from './expedition-kits.mjs';
const data=JSON.parse(readFileSync('public/expedition/content.json'));
const all=JSON.parse(readFileSync('public/expedition/spruce/variants.json'));
const footprint=all.reduce((m,r)=>Math.max(m,Math.min(r.stats.maxRadius,1.045)+Math.hypot(.126,.126*.48)),0);
assert.ok(footprint<1.20);
const regions=data.regions.map(r=>{
 const trees=r.props.filter(p=>p.kind==='pine');
 for(const p of trees){
  const windFootprint=footprint*p.scale;
  assert.ok(trailDistance(p.x,p.z,r.routes)>windFootprint+.62);
  assert.ok(r.sites.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>4.4+windFootprint));
  for(const x of [-.065,0,.065])for(const z of [-.065,0,.065]){
   const footingY=surface(r.terrain,p.x,p.z)-.16*p.scale;
   const localGround=surface(r.terrain,p.x+x*p.scale,p.z+z*p.scale);
   assert.ok(footingY<=localGround-.025*p.scale);
   assert.ok(footingY+.30*p.scale>localGround,'raised test fixture should fail this footing test');
  }
 }
 return {id:r.id,checked:trees.length};
});
writeFileSync('artifacts/spruce/placement.json',JSON.stringify({regions,
 windFootprintPerScale:footprint,preexistingFootprintPerScale:1.2,minTrailClearanceBeyondSpruce:.62,raisedFootingNegativeControl:true},null,2)+'\n');
console.log('Anchored and cleared spruce footprints:',regions);
