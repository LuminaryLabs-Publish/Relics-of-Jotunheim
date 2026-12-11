import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import {writeFile} from 'node:fs/promises';
import {makeR7Mountain} from '../src/r7-mountain-kit.js';
import {createTerrainKit,terrainPasses,profileAt} from '../src/r9-terrain-kit.js';
import {hillFinish,applyHillColor} from '../src/r21-hill-finish.js';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
globalThis.FileReader??=class{result=null;onloadend=null;onerror=null;async readAsArrayBuffer(b){try{this.result=await b.arrayBuffer();this.onloadend?.();}catch(e){this.onerror?.(e);}}};
globalThis.ProgressEvent??=class{constructor(type,opts){this.type=type;Object.assign(this,opts);}};
const dir='artifacts/r21-landforms',rows=[];
const palette={stone:new T.Color('#6e7069'),moss:new T.Color('#535945'),frost:new T.Color('#bec9c7')};
const hillSeed=(90121+2*19349663)>>>0;
const field=createTerrainKit(hillSeed,profileAt(terrainPasses,10));
const geo=new T.PlaneGeometry(3.24,3.24,49,49);
geo.rotateX(-Math.PI/2);
const p=geo.attributes.position,colors=[];
for(let i=0;i<p.count;i++){
 const x=p.getX(i)*32+172,z=p.getZ(i)*32-223,y=field.raw(x,z),e=.14;
 const dx=(field.raw(x+e,z)-field.raw(x-e,z))/(2*e),dz=(field.raw(x,z+e)-field.raw(x,z-e))/(2*e);
 const c=new T.Color('#5e6856').lerp(new T.Color('#a2aca5'),Math.max(.06,Math.min(.62,y*.064)));
 p.setY(i,(y-4)*.081);applyHillColor(c,palette,hillFinish(hillSeed,x,z,{height:y,dx,dz}));colors.push(...c);
}
geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
for(const [name,g] of [['Sawtooth Mountain Close',makeR7Mountain(3,{lod:0,landformPass:3})],['Sawtooth Mountain Skyline',makeR7Mountain(3,{lod:1,landformPass:3})],['Northern Hills Finish Sample',geo]]){
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.9}));m.name=name;
 const bytes=await new GLTFExporter().parseAsync(m,{binary:true});
 const rt=await new GLTFLoader().parseAsync(bytes,'');
 const read=rt.scene.children[0].geometry;
 for(const attr of ['position','normal','color'])assert.deepEqual(read.attributes[attr].array,g.attributes[attr].array);
 assert.deepEqual([...read.index.array],[...g.index.array]);
 const file=name+'.glb';await writeFile(dir+'/'+file,Buffer.from(bytes));
 rows.push({file,vertices:g.attributes.position.count,triangles:g.index.count/3,sha256:createHash('sha256').update(Buffer.from(bytes)).digest('hex'),reimport:true});
}
await writeFile(dir+'/reimport.json',JSON.stringify({rows},null,2)+'\n');
