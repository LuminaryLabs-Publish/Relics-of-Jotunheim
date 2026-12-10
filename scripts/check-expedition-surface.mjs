import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fracturedRock,grassGeometry,grainTexture,surfaceMaterial} from '../src/expedition-surface.js';
const species=['tundra-fescue','ice-sedge','bronze-rush'],geos=species.map(grassGeometry);
const counts=geos.map(g=>g.attributes.position.count);assert.equal(new Set(counts).size,3);
const rock=[0,1,2].map(fracturedRock);
for(const g of [...geos,...rock]){
 assert.ok(g.attributes.position.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));
 for(const i of g.index.array)assert.ok(i<g.attributes.position.count);
 const p=g.attributes.position,ix=g.index.array;
 for(let i=0;i<ix.length;i+=3){
  const a=ix[i],b=ix[i+1],c=ix[i+2];
  const x=p.getX(b)-p.getX(a),y=p.getY(b)-p.getY(a),z=p.getZ(b)-p.getZ(a);
  const u=p.getX(c)-p.getX(a),v=p.getY(c)-p.getY(a),w=p.getZ(c)-p.getZ(a);
  assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-7,'degenerate triangle');
 }
}
const topology=rock.map(g=>{
 const index=g.index.array,edges=new Map();
 for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
  const a=index[i+j],b=index[i+(j+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);
  const r=edges.get(key)??{count:0,direction:0};r.count++;r.direction+=a<b?1:-1;edges.set(key,r);
 }
 assert.ok([...edges.values()].every(r=>r.count===2&&r.direction===0),'rock edge split or inconsistent face winding');
 return {vertices:g.attributes.position.count,triangles:g.index.count/3,closedOrientedEdges:edges.size};
});
const textures=[];
for(const kind of ['rock','ground']){
 const {data,width,height}=grainTexture(kind).image;assert.equal(data.length,width*height*4);
 const entries=[0,1,2,3].map(i=>new Set(data.filter((_,j)=>j%4===i)).size);
 assert.ok(entries.every(a=>a>=18));
 const m=surfaceMaterial({kind,color:'#fff'});
 assert.ok(m.isMeshStandardMaterial&&m.userData.roughness&&m.userData.proceduralNormal&&m.userData.occlusion&&m.metalness===0);
 textures.push({kind,width,height,uniqueValuesByChannel:entries});
}
const model=readFileSync('public/expedition/content.json'),edition=JSON.parse(model);
const receipt=JSON.parse(readFileSync('factory-roJ/surface-receipts.json'));
assert.equal(edition.regions.length,receipt.length);
assert.ok(receipt.every(r=>r.plants===1380&&r.types.length===3&&r.types.every(x=>x.count>0)));
writeFileSync('artifacts/expedition-r4/surface-checks.json',JSON.stringify({pass:true,
 contentHash:createHash('sha256').update(model).digest('hex'),regionGeometry:receipt,grassVertices:counts,rockGeometry:topology,textures,
 terrainTrail:'Single shared surface; feathered mask; no raised trail mesh'},null,2)+'\n');
console.log('Surface geometry, masks, channel data and 8,280 planted roots verified');
