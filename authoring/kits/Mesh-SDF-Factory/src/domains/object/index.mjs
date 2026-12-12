export {bakeMeshSDF,fromBufferGeometry,packAtlasRG8,packNarrowBricks,selectZSlices,sampleSDF,sampleAtlas} from '../../mesh-sdf.mjs';
export {extractIsoSurface,readTriOBJ,toOBJ} from '../../iso-surface.mjs';

// Explicit Object-domain boundary. A documented cap makes an open cavity
// into a closed bake volume without altering the game mesh that generated it.
export function capIndexedRingVolume(positions,indices,{first,last,stride}){
 if(!Number.isInteger(first)||!Number.isInteger(last)||!Number.isInteger(stride)||first<0||last<=first||stride<4)throw Error('Ring range and stride must be explicit');
 const start=first*stride,end=(last+1)*stride,N=stride-1;
 if(end>positions.length/3)throw Error('Ring volume is outside the supplied position buffer');
 const v=Array.from(positions.slice(start*3,end*3)),f=[];
 for(let i=0;i<indices.length;i+=3){const a=indices[i],b=indices[i+1],c=indices[i+2];if(Math.min(a,b,c)>=start&&Math.max(a,b,c)<end)f.push(a-start,b-start,c-start);}
 for(const [out,id] of [[true,0],[false,(last-first)*stride]]){
  const cap=v.length/3,sum=[0,0,0];
  for(let j=0;j<N;j++)for(let k=0;k<3;k++)sum[k]+=v[(id+j)*3+k]/N;
  v.push(...sum);
  for(let j=0;j<N;j++)f.push(cap,out?id+j+1:id+j,out?id+j:id+j+1);
 }
 return {positions:v,indices:f};
}
