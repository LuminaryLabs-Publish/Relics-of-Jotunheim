import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {applyR11Landmark,r11LandmarkRecipe,r11GroundAppearance,R11_LANDMARK_PASSES} from '../src/r11-landmark-kit.js';
import {makeR7Rock} from '../src/r7-rock-kit.js';
import {makeR7Totem} from '../src/r7-totem-kit.js';
import {makeR7Mountain} from '../src/r7-mountain-kit.js';
const data=JSON.parse(fs.readFileSync(new URL('../public/expedition/r7-placements.json',import.meta.url),'utf8'));
const kinds=['rock','totem','mountain'];
const baseMesh=(kind,i,lod,controls)=>kind==='rock'?makeR7Rock(i,lod):kind==='totem'?makeR7Totem(i,{lod}):makeR7Mountain(i,{lod,controls});
const digest=(...arrays)=>{const h=createHash('sha256');for(const a of arrays) h.update(Buffer.from(a.buffer));return h.digest('hex');};
function radius(g){const p=g.attributes.position;let r=0;for(let i=0;i<p.count;i++)r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)));return r;}
test('all 300 placed landmarks retain their contact height, topology, poses and LOD budgets',()=>{
 const count={rock:0,totem:0,mountain:0};
 for(const [region,rows] of Object.entries(data.regions))for(const kind of kinds)for(const instance of rows[kind]){
  const prior=JSON.stringify(instance),recipe=r11LandmarkRecipe(kind,instance,region,5);
  assert.deepEqual(recipe,r11LandmarkRecipe(kind,instance,region,5));
  for(const lod of kind==='mountain'?[1]:[0,1]){
   const g=baseMesh(kind,instance.variant,lod),base=baseMesh(kind,instance.variant,lod,kind==='mountain'?recipe:undefined),p=base.attributes.position;
   const before=base.boundingBox.min.y,foot=radius(base),prevHash=digest(p.array);
   const authored=digest(g.index.array),key=g.attributes.position.count;
   const changed=applyR11Landmark(base,recipe);
   assert.ok(p.array.every(Number.isFinite));assert.ok(changed.attributes.normal.array.every(Number.isFinite));
   assert.equal(digest(changed.index.array), authored);
   assert.equal(changed.attributes.position.count,key);
   assert.notEqual(digest(p.array),prevHash);
   assert.ok(Math.abs(changed.boundingBox.min.y-before)<.000002,'footing must not sink or float');
   assert.ok(radius(changed)<=foot+.000002);
   assert.equal(JSON.stringify(instance),prior);
   const cap=kind==='mountain'?640:kind==='totem'?(lod?1100:5700):(lod?80:500);
   assert.ok(changed.index.count/3<=cap);
   const max=changed.boundingBox.max.y;
   assert.ok(max>0.2 && Number.isFinite(max));
   for(let i=0;i<base.index.count;i+=3){
    const [a,b,c]=base.index.array.subarray(i,i+3),x=p.getX(b)-p.getX(a),y=p.getY(b)-p.getY(a),z=p.getZ(b)-p.getZ(a),
      u=p.getX(c)-p.getX(a),v=p.getY(c)-p.getY(a),w=p.getZ(c)-p.getZ(a);
    assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-10,'face remains nondegenerate');
   }
   g.dispose();base.dispose();
  }
  count[kind]++;
 }
 assert.deepEqual(count,{rock:100,totem:100,mountain:100});
});

test('every pass changes a measured landmark output and reseeds the same base variant per instance',()=>{
 assert.equal(R11_LANDMARK_PASSES.length,5);
 for(const kind of kinds){
  const placement1={variant:14,id:'left',x:-3,z:14}, placement2={...placement1,id:'right',x:3};
  const pack=(p,place)=>{
   const life=r11LandmarkRecipe(kind,place,'highlands',p),mesh=applyR11Landmark(baseMesh(kind,place.variant,1,kind==='mountain'&&p>=4?life:undefined),life);
   const result=digest(mesh.attributes.position.array,mesh.attributes.color.array);mesh.dispose();return result;
  };
  assert.equal(new Set(Array.from({length:6},(_,p)=>pack(p,placement1))).size,6);
  assert.notEqual(pack(5,placement1),pack(5,placement2));
 }
});

test('trail and shore wear changes through five passes without bleeding outside source masks',()=>{
 const near={x:17.2,z:-68.4,seed:47,bladeHeight:14,biome:.76,riverDistance:1.6,riverWidth:2,pathDistance:.94,pathWidth:1.22};
 const rows=Array.from({length:6},(_,p)=>r11GroundAppearance(near,p));
 assert.equal(new Set(rows.map(x=>JSON.stringify(x))).size,6);
 assert.ok(r11GroundAppearance(near).trailWear>0);assert.ok(r11GroundAppearance(near).bankSorting>0);
 for(const conf of [{}, {...near,pathDistance:60,riverDistance:60},{x:1.3e8,z:-5.5e9}]){
  const a=r11GroundAppearance(conf);
  assert.equal(a.trailWear,0);assert.equal(a.bankSorting,0);assert.equal(a.wetness,0);assert.equal(a.gully,0);
  assert.ok(a.tintScale>=.85&&a.tintScale<=1.15);
  assert.deepEqual(a,r11GroundAppearance(conf));
 }
});
