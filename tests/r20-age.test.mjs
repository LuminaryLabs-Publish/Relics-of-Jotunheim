import {createAnatomicalSurface} from '../src/animation/anatomical-surface.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {resolveCharacterRecipe,describeAge,createCharacterSurface,LINEAGES,createFoundryCharacter,bakeCharacterClips} from '../src/character-kit/index.js';
const hash=a=>createHash('sha256').update(ArrayBuffer.isView(a)?Buffer.from(a.buffer,a.byteOffset,a.byteLength):JSON.stringify(a)).digest('hex');
test('age is a saved authoring input and starts at 20',()=>{
 const r=resolveCharacterRecipe({seed:93,proportionModel:'age-driven-v3'});assert.equal(r.age,20);
 assert.equal(resolveCharacterRecipe({age:20}).proportionModel,'age-driven-v3');
 assert.deepEqual(resolveCharacterRecipe(JSON.parse(JSON.stringify(r))),r);
 for(const age of [19.99,91,'20',null,NaN,Infinity])assert.throws(()=>resolveCharacterRecipe({age}),/Age must/);
 assert.throws(()=>resolveCharacterRecipe({age:20,proportionModel:'classic-v1'}),/age-driven/);
});
test('one identity changes mesh, landmarks, and appearance without reseeding',()=>{
 const base={seed:93,skin:'brown',hair:'crop',hairColor:'black',outfit:'warden',axes:{height:1.80}};
 const young=createCharacterSurface({...base,age:20}),adult=createCharacterSurface({...base,age:28}),elder=createCharacterSurface({...base,age:90});
 assert.equal(hash(createCharacterSurface(young.recipe).positions),hash(young.positions));
 for(const axis of ['seed','skin','hair','hairColor','outfit','build','lineage','eyes'])assert.equal(young.recipe[axis],elder.recipe[axis]);
 assert.ok(adult.fit.height>young.fit.height&&adult.fit.height>elder.fit.height);
 assert.ok(Math.abs(young.fit.upperLeg/young.fit.height-elder.fit.upperLeg/elder.fit.height)>.002);
 assert.notEqual(hash(young.positions),hash(elder.positions));assert.notEqual(hash(young.colors),hash(elder.colors));
 assert.notDeepEqual(young.bones,elder.bones);assert.equal(hash(young.indices),hash(elder.indices));
 const legacy=createCharacterSurface({...base,proportionModel:'landmark-growth-v2'});
 assert.equal(hash(legacy.positions),hash(adult.positions));assert.equal(hash(legacy.colors),hash(adult.colors));
});
test('age functions remain continuous, landmarks ordered, and every baked lineage finite',()=>{
 for(let i=20;i<89.99;i+=.1){
  const a=describeAge(i),b=describeAge(i+.001);
  for(const key of ['stature','span','volume','headBreadth','jaw','aging'])assert.ok(Math.abs(a[key]-b[key])<.0001);
 }
 const base=createAnatomicalSurface({spacing:.035});
 for(const lineage of Object.keys(LINEAGES))for(const age of [20,36,55,72,90]){
  const m=createCharacterSurface({lineage,age,seed:91},{baseOverride:base});assert.equal(m.bones.length,22);
  assert.ok(m.positions.every(Number.isFinite));assert.ok(m.normals.every(Number.isFinite));assert.ok(m.colors.every(Number.isFinite));
  assert.ok(m.map.bounds.every((y,i,a)=>!i||y>a[i-1]));
  assert.ok(m.fit.upperLeg>0&&m.fit.lowerLeg>0&&m.fit.hipY<m.fit.headY);
 }
});
test('procedural age motion supplies reusable tracks without changing rig or locomotion authority',()=>{
 const base=createAnatomicalSurface({spacing:.035});
 const make=age=>{const s=createCharacterSurface({age,seed:93},{baseOverride:base});return createFoundryCharacter(s.recipe,{sourceOverride:s,details:false});};
 const a=make(20),b=make(80);
 try{
  const x=bakeCharacterClips(a),y=bakeCharacterClips(b);
  assert.deepEqual(x.map(c=>c.name),['Idle','Walk','Run','Sprint','Guard','Strike','Dodge','Jump','Land']);
  assert.equal(a.jointCount,b.jointCount);assert.ok(x[1].duration>y[1].duration);
  assert.notDeepEqual(x[1].tracks[3].values,y[1].tracks[3].values);
  assert.deepEqual(x[1].tracks[3].values,bakeCharacterClips(a)[1].tracks[3].values);
  for(const clips of [x,y])for(const clip of clips)for(const track of clip.tracks)assert.ok(track.values.every(Number.isFinite));
 }finally{a.dispose();b.dispose();}
});
