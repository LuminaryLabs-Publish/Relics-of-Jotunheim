import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeR7Mountain,mountainRecipe,mountainFamilies} from '../src/r7-mountain-kit.js';

const digest=g=>createHash('sha256').update(Buffer.from(g.attributes.position.array.buffer)).digest('hex');

test('100 deterministic closed mountain variants in five structural families, both LODs',()=>{
 const signatures=[new Set(),new Set()], summaries=[];
 for(let i=0;i<100;i++)for(const lod of [0,1]){
  const mesh=makeR7Mountain(i,{lod}),p=mesh.attributes.position,N=mesh.attributes.normal,ix=mesh.index.array;
  const {min,max}=mesh.boundingBox;
  assert.ok(min.y<0 && max.y>=.65 && max.y<1.67);
  assert.equal(ix.length/3,lod===0?2240:640);
  assert.equal(mesh.attributes.color.count,p.count);
  assert.ok(mesh.attributes.color.array.every(n=>n>=0&&n<=1));
  const edges=new Map();let volume=0,peak=0;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
   assert.ok(Number.isFinite(y)&&Math.hypot(x,z)<=1.15);
   assert.ok(Math.abs(Math.hypot(N.getX(j),N.getY(j),N.getZ(j))-1)<1e-5);
   if(y>p.getY(peak))peak=j;
  }
  assert.ok(N.getY(peak)>0);
  for(let j=0;j<ix.length;j+=3){
   const a=ix[j],b=ix[j+1],c=ix[j+2];
   const ux=p.getX(b)-p.getX(a),uy=p.getY(b)-p.getY(a),uz=p.getZ(b)-p.getZ(a);
   const vx=p.getX(c)-p.getX(a),vy=p.getY(c)-p.getY(a),vz=p.getZ(c)-p.getZ(a);
   const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
   assert.ok(Math.hypot(x,y,z)>1e-7);
   volume+=(x*p.getX(a)+y*p.getY(a)+z*p.getZ(a))/6;
   for(const [j,k] of [[a,b],[b,c],[c,a]]){
    const key=Math.min(j,k)*p.count+Math.max(j,k), old=edges.get(key)??[0,0];
    edges.set(key,[old[0]+1,old[1]+(j<k?1:-1)]);
   }
  }
  assert.ok(volume>.11);
  assert.ok([...edges.values()].every(([use,direction])=>use===2&&direction===0));
  signatures[lod].add(digest(mesh));
  if(lod===0)summaries.push({family:mesh.userData.recipe.family,peak:max.y});
  if(i%13===0){const again=makeR7Mountain(i,{lod});assert.equal(digest(again),digest(mesh));again.dispose();}
  mesh.dispose();
 }
 assert.deepEqual(signatures.map(s=>s.size),[100,100]);
 for(const f of mountainFamilies)assert.equal(summaries.filter(s=>s.family===f).length,20);
});
test('mountain surface controls are bounded and seed-independent structural landmarks persist',()=>{
 const a=mountainRecipe(3,{erosion:-7,layers:89,snow:Infinity});
 const b=mountainRecipe(3,{erosion:1,layers:1,snow:0});
 assert.equal(a.erosion,0);assert.equal(a.layers,6);
 assert.equal(b.layers,1);assert.equal(b.snow,0);
 assert.deepEqual(a.summits,b.summits);
 assert.notEqual(digest(makeR7Mountain(3,{controls:{erosion:0}})),digest(makeR7Mountain(3,{controls:{erosion:1}})));
 assert.throws(()=>makeR7Mountain(100),RangeError);
 assert.throws(()=>makeR7Mountain(0,{lod:7}),RangeError);
});
