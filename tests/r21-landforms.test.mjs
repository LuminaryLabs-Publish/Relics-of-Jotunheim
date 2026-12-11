import test from 'node:test';
import assert from 'node:assert/strict';
import {makeR7Mountain} from '../src/r7-mountain-kit.js';
import {hillFinish} from '../src/r21-hill-finish.js';
import {createWorldFields} from '../src/r9-world-fields.js';
test('all 100 upgrade recipes preserve skyline budgets, X/Z footprints and hidden rim, both LODs',()=>{
 for(let seed=0;seed<100;seed++)for(let lod=0;lod<2;lod++){
  const a=makeR7Mountain(seed,{lod}),b=makeR7Mountain(seed,{lod,landformPass:3}),x=a.attributes.position,y=b.attributes.position;
  assert.equal(a.index.count,b.index.count);assert.deepEqual(a.index.array,b.index.array);assert.equal(x.count,y.count);
  let changed=0;
  for(let i=0;i<x.count;i++){
   assert.equal(x.getX(i),y.getX(i));assert.equal(x.getZ(i),y.getZ(i));
   if(x.getY(i)<0)assert.equal(x.getY(i),y.getY(i));
   else if(Math.abs(x.getY(i)-y.getY(i))>1e-5)changed++;
  }
  const n=b.attributes.normal;
  for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);
  assert.ok(changed>y.count/3);
  assert.ok(b.boundingBox.max.y>=a.boundingBox.max.y*.79&&b.boundingBox.max.y<=a.boundingBox.max.y*1.03);
  a.dispose();b.dispose();
 }
});
test('hill passes alter only material; route, dry support and wet/bridge outputs stay exact',()=>{
 const field=createWorldFields({seed:90121,pass:10,longPass:5}),probe=[];
 let changed=0;
 for(let x=-42;x<42;x+=4.7)for(let z=-390;z<-175;z+=5.21){
  const s=field.sample(x,z),finish=hillFinish(field.seed,x,z,{...s,dx:.43,dz:.21});
  if(s.wet||s.bridge||s.pathDistance-s.pathWidth<=.28){
   assert.deepEqual(finish,{lichen:0,stone:0,frost:0,tint:1});
  }else{
   assert.ok(finish.tint>.82&&finish.tint<1.18);
   if(finish.stone>0||finish.lichen>0)changed++;
  }
  probe.push([x,z,s]);
 }
 assert.ok(changed>300);
 for(const [x,z,s] of probe)assert.deepEqual(field.sample(x,z),s);
});
test('anchored-edge alternate buries the collar while preserving closed indices and footprint',()=>{
 for(let seed=0;seed<100;seed++)for(let lod=0;lod<2;lod++){
  const a=makeR7Mountain(seed,{lod,landformPass:3}),b=makeR7Mountain(seed,{lod,landformPass:3,landformEdge:'anchored'}),x=a.attributes.position,y=b.attributes.position;
  assert.deepEqual(a.index.array,b.index.array);
  const sectors=lod?32:56,rings=lod?9:19;
  assert.ok(b.boundingBox.max.y<a.boundingBox.max.y*.88);
  for(let i=0;i<sectors;i++)assert.ok(y.getY(1+(rings-1)*sectors+i)<-.07);
  for(let i=0;i<x.count;i++){
   assert.equal(x.getX(i),y.getX(i));assert.equal(x.getZ(i),y.getZ(i));
   assert.ok(y.getY(i)>=-.081);
  }
  a.dispose();b.dispose();
 }
});
