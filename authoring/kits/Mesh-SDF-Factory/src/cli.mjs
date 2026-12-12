import {readFile,mkdir,writeFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname,join} from 'node:path';
import {bakeMeshSDF,packAtlasRG8,packNarrowBricks,selectZSlices} from './mesh-sdf.mjs';
import {extractIsoSurface,readTriOBJ,toOBJ} from './iso-surface.mjs';
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
if(process.argv.length<4){
 console.error('Usage: node src/cli.mjs <triangulated.json|triangulated.obj> <output dir> [resolution=48] [auto|signed|unsigned]');
 process.exit(2);
}
const path=resolve(process.argv[2]),dest=resolve(process.argv[3]),resolution=Number(process.argv[4]??48),sign=process.argv[5]??'auto';
const source=await readFile(path,'utf8');
const mesh=extname(path).toLowerCase()==='.obj'?readTriOBJ(source):JSON.parse(source),start=performance.now();
await writeBake(bakeMeshSDF(mesh,{resolution,sign}),dest,performance.now()-start);
}
export async function writeBake(field,dest,bakeMs){
 await mkdir(dest,{recursive:true});
 const atlas=packAtlasRG8(field),bricks=packNarrowBricks(field);
 const i=Array.from({length:9},(_,j)=>Math.round(j*(field.dims[2]-1)/8)),slices=selectZSlices(field,i);
 const le=(x,fn,size)=>{const buf=Buffer.alloc(x.length*size);for(let i=0;i<x.length;i++)buf[fn](x[i],i*size);return buf;};
 const sources=[
  ['field-f32le.bin',le(field.values,'writeFloatLE',4)],
  ['atlas-rg8.bin',atlas.bytes],
  ['brick-index-i32le.bin',le(bricks.table,'writeInt32LE',4)],
  ['brick-samples-i16le.bin',le(bricks.values,'writeInt16LE',2)],
  ['z-slices-i16le.bin',le(slices.values,'writeInt16LE',2)]
 ];
 if(field.signed)sources.push(['isosurface-preview.obj',toOBJ(extractIsoSurface(field))]);
 await Promise.all(sources.map(([n,b])=>writeFile(join(dest,n),b)));
 const {values,...base}=field,{bytes,...am}=atlas,{table,values:stored,...bm}=bricks,{values:cut,...sm}=slices;
 const meta={kit:'Mesh SDF Factory',...base,bakeMilliseconds:bakeMs,atlas:am,bricks:bm,slices:sm,
   axisOrder:'X fastest, then Y, then Z. Coordinates in input model units. Negative is interior.',
   outputs:sources.map(([name,v])=>({name,bytes:typeof v==='string'?Buffer.byteLength(v):v.byteLength}))};
 await writeFile(join(dest,'manifest.json'),JSON.stringify(meta,null,2)+'\n');
 console.log(JSON.stringify(meta,null,2));
}
