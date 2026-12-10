import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import {createR9Stream} from '../src/r9-world-stream.js';
import {streamStages} from '../src/r11-stream-policy.js';
const {regions:[region],seed}=JSON.parse(readFileSync('public/expedition/content.json','utf8'));
const rows=[];
for(const [i,name] of streamStages.entries()){
 const root=new T.Group(),kit=createR9Stream({root,region,seed,authoredHeight:(x,z)=>.004*x+.009*z,streamPass:i+1});
 kit.update(0,-130,{eager:true});const entry=kit.stats();
 kit.update(49,-130,{eager:true});const lateral=kit.stats();
 kit.update(0,-130,{eager:true});const back=kit.stats();
 let finite=true;root.traverse(o=>{const color=o.geometry?.attributes.color; if(color)finite&&=color.array.every(Number.isFinite);});
 if(!finite)throw new Error('Profile '+(i+1)+' nonfinite color');
 kit.dispose();rows.push({name,entry,lateral,back,disposed:kit.stats(),finiteVertexColors:finite,
  noDryClipBaselineTriangles:entry.resident*2*32*32});
}
const sources=['src/r9-world-stream.js','src/r11-stream-policy.js','src/r11-water-kit.js','src/r11-foliage-kit.js','src/r11-landmark-kit.js'];
mkdirSync('artifacts/r11',{recursive:true});
writeFileSync('artifacts/r11/stream-receipt.json',JSON.stringify({scope:'Isolated model/stream logic, not a framerate benchmark',sourceDigests:Object.fromEntries(sources.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),rows},null,2)+'\n');
console.log(rows.map(({entry,back,name})=>({name,water:entry.waterTriangles,resident:entry.resident,returned:back.warm.hits,rebatches:back.rebatches})));
