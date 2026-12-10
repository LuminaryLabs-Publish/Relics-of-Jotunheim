import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SceneProject} from '../.engine-source/kits/simulation/configured-scene-runtime-kit/project.js';
const data=JSON.parse(readFileSync('public/expedition/content.json'));
const dir='artifacts/expedition';mkdirSync(dir,{recursive:true});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'), results=[];
for(const r of data.regions){
 const t=r.terrain,p=new SceneProject();p.create('Relics / '+r.label);
 const id='terrain-'+r.id, positions=t.v.flatMap((y,k)=>[(k%(t.seg+1))*2*t.lim/t.seg-t.lim,y,Math.floor(k/(t.seg+1))*2*t.lim/t.seg-t.lim]);
 const vertices=t.v.map((_,k)=>({id:'v'+k,position:positions.slice(3*k,3*k+3)}));
 const faces=Array.from({length:t.idx.length/3},(_,i)=>({id:'f'+i,vertices:t.idx.slice(i*3,i*3+3).map(k=>'v'+k)}));
 p.execute([{id:'mesh.create',args:{id,mesh:{vertices,faces,attributes:[]}}}]);
 const o=p.addObject('asset',id,{name:r.label+' terrain'});
 p.editNode(o,{transform:{...p.nodes().find(x=>x.id===o).transform,translation:[0,0,0]}});
 const source=p.project.getDocument(id).content;
 if(hash(source.vertices.flatMap(v=>v.position))!==hash(positions)||hash(source.faces.flatMap(f=>f.vertices.map(n=>+n.slice(1))))!==hash(t.idx))throw Error('Authoring changed mesh data '+r.id);
 const packet=p.packet();
 if(!packet.meshes.some(x=>x.id===id))throw Error('Mesh missing from native packet');
 results.push({region:r.id,sourceMesh:id,vertices:positions.length/3,triangles:t.idx.length/3,positionHash:hash(positions),indexHash:hash(t.idx),packetHash:hash(packet)});
}
writeFileSync(dir+'/native-authoring.json',JSON.stringify({engine:'c674a53e054640f5acc035180a2f3fe1d7d4fe03',scope:'Nexus native terrain authoring roundtrip; preview renderer reads the same generated triangles',regions:results},null,2));
console.log(results.length+' native terrain packets verified');
