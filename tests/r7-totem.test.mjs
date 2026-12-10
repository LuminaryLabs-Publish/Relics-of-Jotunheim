import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeR7Totem,makeR7TotemMaterial} from '../src/r7-totem-kit.js';

const digest=g=>createHash('sha256').update(Buffer.from(g.attributes.position.array.buffer)).update(Buffer.from(g.attributes.color.array.buffer)).update(Buffer.from(g.index.array.buffer)).digest('hex');
test('100 deterministic 3D totems: 5 shapes x 5 carved motifs x 4 finishes, both LODs',()=>{
 const hashes=[new Set(),new Set()], seeds=new Set(), silhouette=new Set(), glyph=new Set(),finish=new Set();
 for(let i=0;i<100;i++){
  const geos=[makeR7Totem(i),makeR7Totem(i,{lod:1})];
  const data=geos[0].userData;
  seeds.add(data.seed);silhouette.add(data.silhouette);glyph.add(data.glyph);finish.add(data.finish);
  for(const [lod,g] of geos.entries()){
   hashes[lod].add(digest(g));
   const pos=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color'),idx=g.index;
   assert.ok(pos.array.every(Number.isFinite)&&n.array.every(Number.isFinite));
   assert.ok(c.array.every(x=>x>=0&&x<=1));
   assert.equal(g.boundingBox.min.y,0);
   assert.ok(g.boundingBox.max.y>=1.6&&g.boundingBox.max.y<=3);
   assert.ok(g.userData.footprintRadius<=.9);
   const edge=new Map();
   const first=new Set(),add=(a,b)=>{const key=Math.min(a,b)*pos.count+Math.max(a,b),entry=edge.get(key)??[0,0];entry[0]++;entry[1]+=a<b?1:-1;edge.set(key,entry);};
   for(let j=0;j<idx.count;j+=3){
    const a=idx.getX(j),b=idx.getX(j+1),c=idx.getX(j+2);
    const ux=pos.getX(b)-pos.getX(a),uy=pos.getY(b)-pos.getY(a),uz=pos.getZ(b)-pos.getZ(a);
    const vx=pos.getX(c)-pos.getX(a),vy=pos.getY(c)-pos.getY(a),vz=pos.getZ(c)-pos.getZ(a);
    assert.ok(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)>1e-9);
    assert.ok(a<pos.count&&b<pos.count&&c<pos.count);
    first.add(a);first.add(b);first.add(c);add(a,b);add(b,c);add(c,a);
   }
   assert.equal(first.size,pos.count);
   assert.ok([...edge.values()].every(([count,winding])=>count===2&&winding===0));
   assert.equal(pos.count-edge.size+idx.count/3,2);
  }
  assert.ok(Math.abs(geos[0].userData.height-geos[1].userData.height)<.03);
  assert.ok(Math.abs(geos[0].userData.footprintRadius-geos[1].userData.footprintRadius)<.05);
  assert.ok(geos[1].index.count<geos[0].index.count*.2);
  if(i%17===0)assert.equal(digest(geos[0]),digest(makeR7Totem(i)));
  geos.forEach(g=>g.dispose());
 }
 assert.deepEqual([hashes[0].size,hashes[1].size,seeds.size,silhouette.size,glyph.size,finish.size],[100,100,100,5,5,4]);
});
test('mesh data carries neutral-metalness color/roughness compatible with Three PBR',()=>{
 const m=makeR7TotemMaterial();
 assert.equal(m.metalness,0);assert.ok(m.roughness>=.8);assert.equal(m.vertexColors,true);
 assert.throws(()=>makeR7Totem(100),RangeError);
});
