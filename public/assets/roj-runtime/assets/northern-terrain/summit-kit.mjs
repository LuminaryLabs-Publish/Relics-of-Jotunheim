export const summitLODResolutions=Object.freeze([55,48,41,35,29,24,19,15,11,8]);
export const summitBounds=Object.freeze({west:500,east:1500,south:-3000,north:-4000});
export function summitMesh(fields,level,segments){
 const n=summitLODResolutions[level];if(!n)throw new RangeError('Summit LOD must be from 0 to 9.');
 const {west,east,south,north}=summitBounds,outer=segments*2,margin=26;
 const vertices=[],faces=[];
 const put=(x,z)=>{const id='v'+vertices.length;vertices.push({id,position:[x,fields.height(x,z),z]});return id;};
 const tri=(a,b,c)=>faces.push({id:'f'+faces.length,vertices:[a,b,c]});
 const along=(a,b,i,k)=>a+(b-a)*(i/k);
 const grid=Array.from({length:n+1},(_,j)=>Array.from({length:n+1},(_,i)=>put(along(west+margin,east-margin,i,n),along(south-margin,north+margin,j,n))));
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i],d=grid[j+1][i+1];tri(a,b,c);tri(b,d,c);}
 const boundary=[[],[],[],[]];
 const edge=(side,i)=>{const k=500/segments,t=i*k;return [[west+t,south],[east,south-t],[east-t,north],[west,north+t]][side];};
 for(let s=0;s<4;s++)for(let i=0;i<outer;i++)boundary[s].push(put(...edge(s,i)));
 for(let s=0;s<4;s++)boundary[s].push(boundary[(s+1)%4][0]);
 const inside=[grid[0],grid.map(r=>r[n]),[...grid[n]].reverse(),grid.map(r=>r[0]).reverse()];
 for(let side=0;side<4;side++){
  const P=boundary[side],Q=inside[side];let i=0,j=0;
  while(i<outer||j<n){
   if(i<outer&&(j===n||(i+1)*n<=(j+1)*outer)){tri(P[i],P[i+1],Q[j]);i++;}
   else{tri(P[i],Q[j+1],Q[j]);j++;}
  }
 }
 return {vertices,faces,attributes:[]};
}
