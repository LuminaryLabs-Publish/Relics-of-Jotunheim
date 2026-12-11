import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {R16_ENV_FAMILIES,R16_ENV_ADAPTERS,makeR16EnvironmentVariant,disposeR16EnvironmentVariant,r16EnvironmentSeed,r16PlacedFamilyIndex} from '../src/r16-environment-variants.js';
function inspect(f,seed){
 const g=makeR16EnvironmentVariant(f,seed),hash=createHash('sha256');
 try{
  const box=new T.Box3().setFromObject(g), ext=box.getSize(new T.Vector3()).toArray();
  let triangles=0,vertices=0,parts=0;
  assert.ok(ext.every(n=>Number.isFinite(n)&&n>0&&n<150),f+': degenerate extents '+ext);
  for(const m of g.children){
   const {geometry:geom}=m,{array,count}=geom.attributes.position,index=geom.index;
   assert.ok(array.every(Number.isFinite));
   assert.ok(!index||index.array.every(v=>v>=0&&v<count));
   hash.update(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
   if(index)hash.update(Buffer.from(index.array.buffer,index.array.byteOffset,index.array.byteLength));
   hash.update(JSON.stringify(m.matrix.elements));
   triangles+=(index?.count??count)/3;vertices+=count;parts++;
  }
  assert.ok(triangles>=20&&triangles<28000&&parts>=1,f+': '+seed+' has '+triangles+' triangles');
  return {seed,sha256:hash.digest('hex'),extents:ext.map(n=>+n.toFixed(5)),triangles,vertices,parts};
 }finally{disposeR16EnvironmentVariant(g);}
}
test('100 generated and distinct real geometry variants for each live environment family',()=>{
 const evidence={method:'Fed each seed into actual Three procedural builders; hashes cover geometry buffers and part matrices, not color alone. No screenshot or asset export claim.',families:{}};
 for(const family of R16_ENV_FAMILIES){
  const rows=Array.from({length:100},(_,i)=>inspect(family,r16EnvironmentSeed(i)));
  assert.equal(new Set(rows.map(row=>row.sha256)).size,100,family+': repeated geometry');
  for(const i of [0,31,99])assert.deepEqual(rows[i],inspect(family,r16EnvironmentSeed(i)),family+': unstable repeat');
  evidence.families[family]={adapter:R16_ENV_ADAPTERS[family],samples:rows};
 }
 fs.mkdirSync('artifacts/r16-environment',{recursive:true});
 fs.writeFileSync('artifacts/r16-environment/model-matrix.json',JSON.stringify(evidence));
});
test('stable placement seed leaves source coordinates, unsigned ownership and authored layout untouched',()=>{
 const data=JSON.parse(fs.readFileSync('public/expedition/content.json','utf8'));
 const props=data.regions.flatMap(({props})=>props);
 const before=JSON.stringify(props);
 assert.ok([...new Set(props.map(p=>p.kind))].every(kind=>R16_ENV_FAMILIES.includes(kind)));
 const first=props.slice(0,50).map(p=>r16PlacedFamilyIndex(90121,p.x,p.z));
 assert.ok(new Set(first).size>30);assert.ok(first.every(n=>n>=0&&n<100));
 assert.equal(JSON.stringify(props),before);
 assert.deepEqual(props.slice(0,50).map(p=>r16PlacedFamilyIndex(90121,p.x,p.z)),first);
});
test('visible sockets remain mated through 100 seeded prop assemblies',()=>{
 const required={'standing-stone':[['shaft','inset']],waystone:[['shaft','inset'],['shaft','lamp']],
  'rune-stone':[['tablet','slit']],'stone-arch':[['left','lintel'],['right','lintel']],
  'survey-cairn':[['base','collar'],['collar','gem']],'training-dummy':[['fixed upright','wrapped head']]};
 for(const [family,pairs] of Object.entries(required))for(let i=0;i<100;i++){
  const model=makeR16EnvironmentVariant(family,r16EnvironmentSeed(i));
  try{
   for(const [one,two] of pairs){
    const u=new T.Box3().setFromObject(model.getObjectByName(one)),v=new T.Box3().setFromObject(model.getObjectByName(two));
    assert.ok(u.intersectsBox(v),[family,i,one,two,u.distanceToPoint(v.getCenter(new T.Vector3()))].join(': '));
   }
  }finally{disposeR16EnvironmentVariant(model);}
 }
});
