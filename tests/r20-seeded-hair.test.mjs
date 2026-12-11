import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {HAIR_STYLES,LINEAGES,resolveCharacterRecipe} from '../src/character-kit/recipe.js';
import {bindMap,createCharacterSurface} from '../src/character-kit/surface.js';
import {resolveHairDesign,createProceduralHair} from '../src/character-kit/hair-kit.js';
import {createFoundryCharacter} from '../src/character-kit/index.js';
import {createAnatomicalSurface} from '../src/animation/anatomical-surface.js';
const recipe=(options={})=>resolveCharacterRecipe({age:20,hair:'waves',seed:93,hairColor:'brown',...options});
const build=(r,lod='hero')=>createProceduralHair({recipe:r,map:bindMap(r),lod});
const tris=g=>g.children.reduce((v,m)=>v+m.geometry.index.count/3,0);
const hash=g=>createHash('sha256').update(Buffer.from(g.children.flatMap(m=>[...new Uint8Array(m.geometry.attributes.position.array.buffer)]))).digest('hex');
test('seeded hair is stable, changes real geometry with seed, and color is independent',()=>{
 const opts={axes:recipe().axes},a=build(recipe(opts)),b=build(recipe(opts)),other=build(recipe({...opts,seed:94})),silver=build(recipe({...opts,hairColor:'silver'}));
 assert.equal(hash(a),hash(b));assert.equal(hash(a),hash(silver));assert.notEqual(hash(a),hash(other));
 assert.notEqual(a.children[0].material.color.getHex(),silver.children[0].material.color.getHex());
});
test('the same scalp factory produces six distinct 3-D shapes and an actual bald option',()=>{
 assert.equal(build(recipe({hair:'bald'})),null);
 const seen=new Set();
 for(const hair of HAIR_STYLES.filter(h=>h!=='bald')){
  const a=build(recipe({hair})),b=build(recipe({hair}),'crowd'),bounds=new T.Box3().setFromObject(a),size=bounds.getSize(new T.Vector3());
  assert.ok(size.x>.1&&size.y>.06&&size.z>.1,hair);
  assert.ok(tris(b)<tris(a)*.26);assert.ok(tris(a)<12500);
  assert.ok(a.children.every(o=>[...o.geometry.attributes.normal.array].every(Number.isFinite)));
  // The fitted skull cap is not rotated inside out relative to its top.
  assert.ok(a.children[0].geometry.attributes.normal.getY(0)>.9);
  const index=a.children[0].geometry.index;
  assert.equal(index.count%3,0);
  seen.add(hash(a));
 }
 assert.equal(seen.size,6);
});
test('procedural hair recipe controls alter geometry; ages and all fantasy lineages stay fitted',()=>{
 const input=recipe({hairAxes:{density:1.13,part:.29,curl:1.16,length:.96}});
 assert.deepEqual(input,resolveCharacterRecipe(JSON.parse(JSON.stringify(input))));
 assert.throws(()=>recipe({hairAxes:{density:3}}),/Invalid hair control/);
 assert.throws(()=>recipe({hairAxes:{hairline:.6}}),/Invalid hair control/);
 assert.notEqual(hash(build(input)),hash(build(recipe({hairAxes:{...input.hairAxes,part:-.75}}))));
 assert.ok(tris(build(recipe({hairAxes:{density:.5}})))<tris(build(recipe({hairAxes:{density:1.55}}))));
 const base=createAnatomicalSurface({spacing:.027});
 for(const lineage of Object.keys(LINEAGES)){
  const r=recipe({lineage,age:72,hair:'braid'});
  const s=createCharacterSurface(r,{baseOverride:base,hairSurface:'procedural'}),unit=createFoundryCharacter(r,{sourceOverride:s,hairLod:'crowd'});
  const hair=unit.scene.getObjectByName('Seeded Hair · braid');
  assert.equal(hair.parent.name,'head');assert.equal(hair.userData.lod,'crowd');assert.equal(unit.jointCount,22);
  assert.equal(resolveHairDesign(r).style,'braid');
 }
});
