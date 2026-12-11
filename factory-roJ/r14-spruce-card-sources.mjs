// Export the actual procedural mesh triangles for the offline alpha bake.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {foliageGeometry} from '../src/r11-foliage-kit.js';
import {makeSpruce} from '../src/spruce-kit.js';

const forest=Array.from({length:10},(_,i)=>({
 id:'forest-'+i,source:'foliageGeometry(tree,'+i+',0,1)',geometries:[foliageGeometry('tree',i,0,1)]
}));
const hero=[3083,4149,8317].map(seed=>({
 id:'hero-'+seed,source:'makeSpruce('+seed+',lod=1)',geometries:Object.values(makeSpruce(seed,{lod:1}).parts).filter(Boolean)
}));
const inputs=[...forest,...hero].map(({id,source,geometries})=>{
 const parts=geometries.map(g=>{
  const {position,color}=g.attributes;
  return {p:[...position.array],c:color?[...color.array]:null,i:[...g.index.array]};
 });
 return {id,source,meshHash:createHash('sha256').update(JSON.stringify(parts)).digest('hex'),parts};
});
if(!process.argv[2])throw Error('Specify offline mesh export path');
fs.writeFileSync(process.argv[2],JSON.stringify(inputs));
