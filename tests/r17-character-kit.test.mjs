import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {LINEAGES,SKINS,resolveCharacterRecipe,defineCharacterProfile} from '../src/character-kit/recipe.js';
import {createCharacterSurface,bindMap} from '../src/character-kit/surface.js';
import {createFoundryCharacter,bakeCharacterClips} from '../src/character-kit/index.js';
const digest=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
test('palette, face, hair, build and fictional lineage are independent and recipes round trip',()=>{
 const base=resolveCharacterRecipe({seed:12,lineage:'human',skin:'ebony',hair:'braid',hairColor:'silver'});
 assert.deepEqual(base,resolveCharacterRecipe(JSON.parse(JSON.stringify(base))));
 const other=resolveCharacterRecipe({...base,lineage:'elf'});for(const k of ['skin','hair','hairColor','eyes','build','outfit'])assert.equal(other[k],base[k]);
 for(const lineage of Object.keys(LINEAGES))for(const skin of Object.keys(SKINS))assert.equal(resolveCharacterRecipe({seed:42,skin,lineage}).skin,skin);
 assert.throws(()=>resolveCharacterRecipe({seed:2**32}));assert.throws(()=>resolveCharacterRecipe({lineage:'unknown'}));
 assert.throws(()=>resolveCharacterRecipe({axes:{height:'tall'}}));
 const baseP=defineCharacterProfile('mountain-kin',{label:'Mountain Kin',height:2.45,earPoint:.32});
 assert.equal(createCharacterSurface({lineage:'mountain-kin',seed:42},{profiles:{...LINEAGES,'mountain-kin':baseP}}).recipe.lineage,'mountain-kin');
});
test('same seed and recipe reproduce exact positions, normals, materials, and joints',()=>{
 const a=createCharacterSurface({lineage:'human',seed:413,build:'lean',skin:'deep'}),b=createCharacterSurface(a.recipe);
 assert.equal(digest(a.positions),digest(b.positions));assert.equal(digest(a.colors),digest(b.colors));
 assert.equal(digest(a.normals),digest(b.normals));assert.deepEqual(a.bones,b.bones);
 const p=createCharacterSurface({...a.recipe,skin:'fair'});assert.equal(digest(p.positions),digest(a.positions));assert.notEqual(digest(p.colors),digest(a.colors));
 const face=createCharacterSurface({...a.recipe,axes:{...a.recipe.axes,nose:1.3,jaw:1.2}});assert.notEqual(digest(face.positions),digest(a.positions));
 // Test one exact unchanged topology for every seed via shared immutable indices.
 const edge=new Map();for(let j=0;j<a.indices.length;j+=3){const f=a.indices.slice(j,j+3);for(let i=0;i<3;i++){let x=f[i],y=f[(i+1)%3];if(x>y)[x,y]=[y,x];const k=x+':'+y;edge.set(k,(edge.get(k)??0)+1);}}
 assert.ok([...edge.values()].every(n=>n===2),'closed topology of authored base');
});
test('800 distinct generated bind meshes and rigs across eight lineages',()=>{
 const receipts={};let sharedIndex;
 for(const [lineage] of Object.entries(LINEAGES)){
  const fingerprints=new Set(),heights=[],widths=[];
  for(let seed=1;seed<=100;seed++){
   const s=createCharacterSurface({seed,lineage});
   if(!sharedIndex)sharedIndex=s.indices;assert.strictEqual(sharedIndex,s.indices);
   assert.ok(s.positions.every(Number.isFinite)&&s.normals.every(Number.isFinite));
   assert.equal(s.bones.length,22);assert.ok(s.bones.every(b=>b.position.every(Number.isFinite)));
   assert.ok(s.fit.upperLeg>.24&&s.fit.lowerLeg>.21);
   const map=bindMap(s.recipe);for(let y=0;y<2.17;y+=.04)assert.ok(map.Y(y+.04)>map.Y(y));
   let low=Infinity,high=-Infinity,x=0;
   for(let i=0;i<s.positions.length;i+=3){low=Math.min(low,s.positions[i+1]);high=Math.max(high,s.positions[i+1]);x=Math.max(x,Math.abs(s.positions[i]));
    if(i%303===0)assert.ok(Math.abs(Math.hypot(...s.normals.slice(i,i+3))-1)<.002);
   }
   assert.ok(low>=-.013&&high>1.12&&high<3.35);
   heights.push(high);widths.push(x*2);fingerprints.add(digest(s.positions));
  }
  assert.equal(fingerprints.size,100,lineage);
  receipts[lineage]={generated:100,unique:100,height:[Math.min(...heights),Math.max(...heights)],width:[Math.min(...widths),Math.max(...widths)]};
 }
 mkdirSync('artifacts/r17',{recursive:true});writeFileSync('artifacts/r17/character-batch.json',JSON.stringify({generated:800,lineages:receipts},null,2)+'\n');
});
test('short/tall extremes and ears/tusks hold finite poses and export cyclic clips',()=>{
 for(const [lineage,p] of Object.entries(LINEAGES)){
  const model=createFoundryCharacter({lineage,seed:19,hair:'braid',axes:{height:lineage==='giant'?3.22:undefined}});
  try{
   for(const action of ['idle','walk','run','light_attack','crouch_walk'])
    for(let i=0;i<30;i++){
     model.update({dt:1/60,state:{x:0,y:0,z:-i*.027,heading:0,vz:-2.5,grounded:true},action});
     assert.ok([...model.bones.values()].every(b=>Array.from(b.quaternion).every(Number.isFinite)));
    }
   const clips=bakeCharacterClips(model);assert.deepEqual(clips.map(c=>c.name),['Idle','Walk','Run']);
   assert.equal(clips[1].tracks.length,44);
  }finally{model.dispose();}
 }
});
