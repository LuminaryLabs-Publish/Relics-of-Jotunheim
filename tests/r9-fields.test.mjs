import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorldFields,r9WorldPasses} from '../src/r9-world-fields.js';
import {terrainPasses,profileAt,createTerrainKit} from '../src/r9-terrain-kit.js';
import {riverPasses,createRiverKit} from '../src/r9-river-kit.js';
import {pathPasses,createPathKit} from '../src/r9-path-kit.js';

const numbers=o=>Object.values(o).filter(v=>typeof v==='number');
const compare=(before,after,keys)=>keys.some(k=>Math.abs(before[k]-after[k])>1e-8);

test('patch shared edges match exactly for every stored field and seeded revision',()=>{
 for(const pass of [1,5,10])for(const [cx,cz] of [[-1,-1],[0,0],[613800,-346600],[-8219012,8484041]]){
  const w=createWorldFields({seed:90121,pass}),o={resolution:14,size:48.25},r=o.resolution;
  const a=w.patch(cx,cz,o), b=w.patch(cx+1,cz,o), c=w.patch(cx,cz+1,o);
  for(const key of ['height','groundHeight','waterHeight','wet','bridge','biome','roadMask']){
   for(let n=0;n<=r;n++){
    assert.equal(a[key][n*(r+1)+r],b[key][n*(r+1)]);
    assert.equal(a[key][r*(r+1)+n],c[key][n]);
   }
  }
  assert.ok(a.height.every(Number.isFinite));
 }
});

test('seed/run reproducibility, sign crossings and reasonable bounds across distant coordinates',()=>{
 const a=createWorldFields(), b=createWorldFields(), c=createWorldFields({seed:99911});
 for(const [x,z] of [[0,0],[-4831,3288],[1007000,-54100000],[-330056276,890200999]]){
  const ea=a.sample(x,z),eb=b.sample(x,z),ec=c.sample(x,z);
  assert.deepEqual(ea,eb);
  assert.ok(numbers(ea).every(Number.isFinite));
  assert.ok(ea.height > -16 && ea.height < 29);
  assert.ok(ea.biome >= 0 && ea.biome <= 1);
  assert.notDeepEqual(ea,ec);
 }
 assert.ok(Math.abs(a.pathCenter(0))<1e-12);
 assert.throws(()=>a.patch(.1,0));
 assert.throws(()=>createWorldFields({pass:11}));
});

test('wide rivers retain continuous water through crowns and drain downhill within a band',()=>{
 for(const seed of [11217,90121,179713]){
  const w=createWorldFields({seed});
  for(const band of [-4,-1,0,1,8]){
   let last=Infinity;
   for(let x=-625;x<=625;x+=2.6){
    const f=w.sample(x,w.riverCenter(x,band));
    assert.equal(f.riverBand,band);
    assert.ok(f.wet,f);
    assert.ok(f.waterHeight>=f.groundHeight+.3);
    assert.ok(f.waterHeight<=last+1e-9);
    last=f.waterHeight;
   }
  }
 }
});

test('both trail routes remain continuous and provide dry walkable crossings over wet beds',()=>{
 for(const seed of [11217,90121,179713]){
  const w=createWorldFields({seed});
  for(const route of [0,1]){
   let last=null,crossed=0;
   for(let z=-420;z<=420;z+=.18){
    const f=w.sample(w.pathCenter(z,route),z);
    assert.equal(f.path,true);
    if(f.bridge&&f.wet){
     assert.ok(f.height>f.waterHeight+.25);
     assert.ok(f.groundHeight<f.waterHeight);
     crossed++;
    }
    if(last!==null)assert.ok(Math.abs(f.height-last)/.18<.55,JSON.stringify({seed,z,dy:f.height-last}));
    last=f.height;
   }
   assert.ok(crossed>50);
  }
 }
});

test('all nine upgrades beyond the base change a measurable output in each field kit',()=>{
 const rect=Array.from({length:1800},(_,i)=>[(i*247%1557)*.61-453,(i*243%884)*.94-433]);
 const links=createWorldFields();
 for(let z=-330;z<=330;z+=.23){const x=links.pathCenter(z);rect.push([x,z],[x+1.5,z],[x+2.15,z]);}
 for(let p=2;p<=10;p++){
  const a=profileAt(terrainPasses,p-1),A=profileAt(terrainPasses,p);
  const b=profileAt(riverPasses,p-1),B=profileAt(riverPasses,p);
  const c=profileAt(pathPasses,p-1),C=profileAt(pathPasses,p);
  const terrain1=createTerrainKit(90121,a),terrain2=createTerrainKit(90121,A);
  const river1=createRiverKit(90121,b),river2=createRiverKit(90121,B);
  const road1=createPathKit(90121,c),road2=createPathKit(90121,C);
  let t=0,h=0,d=0;
  for(const [x,z] of rect){
   const land1=terrain1.raw(x,z),land2=terrain2.raw(x,z),r=river2.section(x,z);
   const f=terrain1.derive(x,z,land1,r),g=terrain2.derive(x,z,land2,r);
   t+=+compare(f,g,['groundHeight','erosion','biome']);
   h+=+compare(river1.section(x,z),r,['distance','width','waterHeight','bed','valley','bar']);
   const u=road1.section(x,z,terrain2.raw),v=road2.section(x,z,terrain2.raw);
   const before=road1.condition(g,u,r),after=road2.condition(g,v,r);
   d+=+(compare(u,v,['distance','width','shoulder','wear'])||compare(before,after,['height','roadMask']));
  }
  assert.ok(t>0&&h>0&&d>0,JSON.stringify({p,t,h,d}));
 }
 assert.equal(r9WorldPasses.length,10);
});
