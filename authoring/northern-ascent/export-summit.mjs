import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createEngine} from 'nexusengine';
import {createAuthoringDomain} from 'nexusengine/domains/authoring';
import {composeTerrain,terrainChunk} from '../../public/assets/roj-runtime/assets/northern-terrain/seeded-world-blockout.mjs';
const seed=Number(process.argv[2]??90230),path='summit-editable';
mkdirSync(path,{recursive:true});
const e=createEngine({kits:createAuthoringDomain()});
const {fields,packet}=composeTerrain(e,seed,26,{withCave:true,withSummit:true});
const source=e.n.authoringProject,summary=[];
for(let n=0;n<10;n++){
 const id='final-mountain-lod-'+n,mesh=source.getDocument(id).content,names=new Map();
 const obj=['# Relics of Jotunheim • local origin (500, 0, -3000) in world metres','o '+id];
 mesh.vertices.forEach(({id,position:[x,y,z]},i)=>{names.set(id,i+1);obj.push(`v ${x-500} ${y} ${z+3000}`);});
 mesh.faces.forEach(f=>obj.push('f '+f.vertices.map(v=>names.get(v)).join(' ')));
 const edgePoints=new Map(mesh.vertices.filter(v=>v.position[0]===500||v.position[0]===1500||v.position[2]===-3000||v.position[2]===-4000).map(v=>[v.position[0].toFixed(6)+','+v.position[2].toFixed(6),v.position[1]]));
 assert.equal(edgePoints.size,208);
 for(const [cx,cz,check] of [[0,6,v=>v[0]===500],[0,7,v=>v[0]===500],[3,6,v=>v[0]===1500],[3,7,v=>v[0]===1500],[1,5,v=>v[2]===-3000],[2,5,v=>v[2]===-3000]]){
  for(const {position:[x,y,z]} of terrainChunk(fields,cx,cz,26).vertices.filter(v=>check(v.position)))assert.equal(edgePoints.get(x.toFixed(6)+','+z.toFixed(6)),y);
 }
 writeFileSync(path+'/'+id+'.obj',obj.join('\n')+'\n');
 if(n===0)writeFileSync(path+'/final-mountain-lod-0.nexus-mesh.json',JSON.stringify(mesh));
 summary.push({lod:n,vertices:mesh.vertices.length,triangles:mesh.faces.length});
}
assert.ok(summary.every((q,i)=>i===0||q.triangles<summary[i-1].triangles));
writeFileSync(path+'/summit-manifest.json',JSON.stringify({seed,worldOrigin:[500,0,-3000],units:'meters',authoringHash:packet.hash,lods:summary},null,2));console.log(summary);
