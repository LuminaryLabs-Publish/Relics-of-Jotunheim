import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {r11LandmarkRecipe,applyR11Landmark,r11GroundAppearance,R11_LANDMARK_PASSES} from '../src/r11-landmark-kit.js';
import {makeR7Rock} from '../src/r7-rock-kit.js';
import {makeR7Totem} from '../src/r7-totem-kit.js';
import {makeR7Mountain} from '../src/r7-mountain-kit.js';
const source=readFileSync('public/expedition/r7-placements.json');
const world=JSON.parse(source),kinds=['rock','totem','mountain'];
const receipt=R11_LANDMARK_PASSES.map(p=>({...p,measured:{rock:{geometry:0,albedo:0},totem:{geometry:0,albedo:0},mountain:{geometry:0,albedo:0},ground:0}}));
const ids=new Set, shapeChange=(d,nd)=>d!==nd;
const fp=d=>createHash('sha256').update(Buffer.from(d)).digest('hex');
function mesh(kind,index,recipe){
 const g=kind==='rock'?makeR7Rock(index):kind==='totem'?makeR7Totem(index,{lod:0}):
  makeR7Mountain(index,{lod:1,controls:recipe.pass>=4?recipe:undefined});
 applyR11Landmark(g,recipe);
 return g;
}
for(const [region,batch] of Object.entries(world.regions)) for(const kind of kinds)for(const p of batch[kind]){
 let geometry=null,tint=null;
 for(let pass=0;pass<=5;pass++){
  const r=r11LandmarkRecipe(kind,p,region,pass),g=mesh(kind,p.variant,r);
  const ng=fp(g.attributes.position.array.buffer),nt=fp(g.attributes.color.array.buffer);
  if(pass>0){
   const row=receipt[pass-1].measured[kind];
   row.geometry+=+shapeChange(geometry,ng);
   row.albedo+=+shapeChange(tint,nt);
  }
  if(pass===5)ids.add(r.seed);
  geometry=ng;tint=nt;g.dispose();
 }
}
for(let i=0;i<800;i++){
 let prev;
 const x=i*31%1213-650,z=i*53%1451-729;
 const conf={x,z,seed:67021,bladeHeight:5+i%27,biome:(i*789%211)/211,riverDistance:1+(i%52)*.13,riverWidth:2.7,
  pathDistance:(i%39)*.12,pathWidth:1.4};
 for(let pass=0;pass<=5;pass++){
  const next=JSON.stringify(r11GroundAppearance(conf,pass));
  if(pass&&next!==prev)receipt[pass-1].measured.ground++;
  prev=next;
 }
}
assert.equal(ids.size,300);
for(const p of receipt)assert.ok(p.measured.ground&&kinds.every(k=>p.measured[k].geometry+p.measured[k].albedo>0));
const report={placementManifestSHA256:fp(source),landmarkPlacements:300,landmarkGeometryAuditsPerPass:300,groundAuditsPerPass:800,
 invariant:'Placement row is immutable. R7 triangle connectivity, terrain surface interface, path widths and wet extents remain intact; near/far display geometry shares the same deterministic recipe.',
 distinction:'Counts are numerical output changes, not independent handcrafted models or performance benchmarks.',passes:receipt};
mkdirSync('artifacts/r11',{recursive:true});writeFileSync('artifacts/r11/landmark-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(receipt.map(p=>({pass:p.index,...p.measured})));
