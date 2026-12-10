import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createWorldFields} from '../src/r9-world-fields.js';
const field=createWorldFields({seed:90121,pass:10});
const keys=[[-1,-4],[0,-4],[-1,-5],[0,-5]],resolution=32,size=48;
const arrays=['height','groundHeight','waterHeight','roadMask','biome','wet','bridge'];
const rows=keys.map(([x,z])=>{const p=field.patch(x,z,{resolution,size});const out={cx:x,cz:z,x:p.originX,z:p.originZ,resolution,size};
 for(const k of arrays)out[k]=Array.from(p[k]);
 return {...out,sha256:createHash('sha256').update(JSON.stringify(out)).digest('hex')};
});
function border(a,b,key){
 const n=resolution+1;return Array.from({length:n},(_,i)=>a[key][i*n+resolution]===b[key][i*n]).every(Boolean);
}
if(!arrays.every(k=>border(rows[0],rows[1],k)&&border(rows[2],rows[3],k)))throw Error('R9 sample export lost a seam');
fs.mkdirSync('artifacts/r9',{recursive:true});
fs.writeFileSync('artifacts/r9/patch-samples.json',JSON.stringify({seed:field.seed,pass:field.pass,rowOrder:'z-major then x',coordinateUnits:'meters',columns:arrays,rows}));
