// Real runtime asset source, loaded from a separate local Relics build.
import {mkdir,writeFile} from 'node:fs/promises';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';import {capIndexedRingVolume,bakeMeshSDF,selectZSlices,sampleSDF} from '../src/domains/object/index.mjs';import {writeBake} from '../src/cli.mjs';
globalThis.document={createElement:()=>({relList:{supports:()=>true}})};
const root=pathToFileURL(resolve(process.argv[2])+'/').href;
const {makeCohesiveSerpent}=await import(root+'assets/roj-runtime/sea/cohesion-kit.mjs');
const dest=new URL('../examples/object/serpent-mouth/',import.meta.url).pathname;
await mkdir(dest,{recursive:true});
const s=makeCohesiveSerpent({seed:511}),notes=[];
for(const g of [.60,1]){
 s.pose(g,0);s.finishFrame();const v=s.lining.geometry;
 const m=capIndexedRingVolume(v.attributes.position.array,v.index.array,{first:35,last:72,stride:49});
 const start=performance.now(),f=bakeMeshSDF(m,{resolution:55,padding:4,sign:'signed'}),elapsed=performance.now()-start;
 assert.equal(f.diagnostics.boundaryEdges,0);assert.equal(f.diagnostics.nonmanifoldEdges,0);
 const d=sampleSDF(f,0,2,0);assert.ok(d<-5,'Cavity should be negative');
 const expected=sampleSDF(f,47,33,-17);assert.ok(expected>0,'Outside mouth should be positive');
 const key=g===1?'fully-open':'partly-open';
 const at=z=>Math.max(0,Math.min(f.dims[2]-1,Math.round((z-f.origin[2])/f.step)));
 const slices=selectZSlices(f,[-80,-62,-46,-26,-14,0,13,24,32].map(at));
 const p={gape:g,key,dims:f.dims,origin:f.origin,step:f.step,center:d,outside:expected,elapsedMs:elapsed,cappedHull:true,diagnostics:f.diagnostics,slices:slices.zPositions};
 notes.push(p);
 await writeFile(dest+key+'-source.json',JSON.stringify(m));
 await writeBake(f,dest+key,elapsed);
 const data=Buffer.alloc(slices.values.length*2);for(let i=0;i<slices.values.length;i++)data.writeInt16LE(slices.values[i],i*2);
 await writeFile(dest+key+'/game-height-slices.i16le',data);
 const {values,...metadata}=slices;
 await writeFile(dest+key+'/game-height-slices.json',JSON.stringify({...metadata,use:'mouth-local sign contour on selected horizontal water planes; not an exact 2D Euclidean distance outside that slice'},null,2)+'\n');
}
await writeFile(new URL('../evidence/real-mouth-bake.json',import.meta.url),JSON.stringify(notes,null,2)+'\n');
