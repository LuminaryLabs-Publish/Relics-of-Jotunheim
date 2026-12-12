// Mesh SDF Factory · indexed triangles in one explicit coordinate frame.
const cube=x=>x*x*x;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=Number.isFinite;
const flat=a=>Array.isArray(a)&&Array.isArray(a[0])?a.flat():a;
const k3=(x,y,z,nx,ny)=>x+nx*(y+ny*z);
const hashVec=(x,y,z,e)=>Math.round(x/e)+':'+Math.round(y/e)+':'+Math.round(z/e);
export function fromBufferGeometry(geometry){
 const a=geometry?.attributes?.position;
 if(!a||a.itemSize!==3)throw TypeError('Expected a BufferGeometry position attribute with three components');
 const positions=new Float64Array(a.count*3);for(let i=0;i<a.count;i++){
  positions[3*i]=a.getX(i);positions[3*i+1]=a.getY(i);positions[3*i+2]=a.getZ(i);
 }
 const indices=geometry.index?Array.from({length:geometry.index.count},(_,i)=>geometry.index.getX(i)):undefined;
 return {positions,indices};
}
export function prepareMesh(input,{weldEpsilon}={}){
 const src=flat(input?.positions??input?.vertices),srcId=flat(input?.indices??input?.triangles);
 if(!src||src.length<9||src.length%3||!Array.from(src).every(finite))throw TypeError('Triangle input needs finite x,y,z triples');
 const ids=srcId??Array.from({length:src.length/3},(_,i)=>i);
 if(!ids.length||ids.length%3||!Array.from(ids).every(i=>Number.isInteger(i)&&i>=0&&i<src.length/3))throw TypeError('Invalid triangle indices');
 const pmin=[Infinity,Infinity,Infinity],pmax=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<src.length;i++){const axis=i%3;pmin[axis]=Math.min(pmin[axis],src[i]);pmax[axis]=Math.max(pmax[axis],src[i]);}
 const extent=Math.max(...pmax.map((v,i)=>v-pmin[i]));
 if(!(extent>0)||!finite(extent))throw Error('Mesh has no finite extent');
 const epsilon=weldEpsilon??extent*1e-7;
 if(!(epsilon>0)||!finite(epsilon))throw Error('Weld epsilon must be positive and finite');
 const p=[],weld=new Map(),used=new Int32Array(src.length/3);
 for(let i=0;i<src.length;i+=3){
  const x=src[i],y=src[i+1],z=src[i+2],key=hashVec(x-pmin[0],y-pmin[1],z-pmin[2],epsilon);
  if(!weld.has(key)){weld.set(key,p.length/3);p.push(x,y,z);}
  used[i/3]=weld.get(key);
 }
 const t=[],edge=new Map(),seen=new Set();let degenerate=0,duplicates=0;
 for(let j=0;j<ids.length;j+=3){
  const a=used[ids[j]],b=used[ids[j+1]],c=used[ids[j+2]];
  const A=a*3,B=b*3,C=c*3,ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[C]-p[A],vy=p[C+1]-p[A+1],vz=p[C+2]-p[A+2];
  if(a===b||b===c||a===c||Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)<=epsilon*epsilon){degenerate++;continue;}
  const key=[a,b,c].sort((x,y)=>x-y).join(':');if(seen.has(key)){duplicates++;continue;}seen.add(key);
  t.push({a:A,b:B,c:C,lo:[0,1,2].map(i=>Math.min(p[A+i],p[B+i],p[C+i])),hi:[0,1,2].map(i=>Math.max(p[A+i],p[B+i],p[C+i])),center:[0,1,2].map(i=>(p[A+i]+p[B+i]+p[C+i])/3)});
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const id=Math.min(u,v)+':'+Math.max(u,v),s=edge.get(id)??[0,0];s[0]++;s[1]+=u<v?1:-1;edge.set(id,s);
  }
 }
 if(!t.length)throw Error('No usable triangles remain');
 let boundary=0,nonmanifold=0,inconsistent=0;for(const [count,orient] of edge.values()){
  if(count===1)boundary++;if(count>2)nonmanifold++;if(count===2&&orient)inconsistent++;
 }
 const bounds={min:[0,1,2].map(i=>t.reduce((a,v)=>Math.min(a,v.lo[i]),Infinity)),max:[0,1,2].map(i=>t.reduce((a,v)=>Math.max(a,v.hi[i]),-Infinity))};
 const diagnostics={inputVertices:src.length/3,weldedVertices:p.length/3,triangles:t.length,degenerate,duplicates,boundaryEdges:boundary,nonmanifoldEdges:nonmanifold,inconsistentWindingEdges:inconsistent,closedEdges:boundary===0&&nonmanifold===0,selfIntersections:'not checked',weldEpsilon:epsilon};
 return {positions:Float64Array.from(p),triangles:t,diagnostics,bounds};
}
function hierarchy(tris){
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(const q of tris)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],q.lo[i]);hi[i]=Math.max(hi[i],q.hi[i]);}
 if(tris.length<=9)return {lo,hi,tris};
 let axis=0;for(let i=1;i<3;i++)if(hi[i]-lo[i]>hi[axis]-lo[axis])axis=i;
 tris.sort((u,v)=>u.center[axis]-v.center[axis]);const at=tris.length>>1;
 return {lo,hi,left:hierarchy(tris.slice(0,at)),right:hierarchy(tris.slice(at))};
}
const stepSq=(x,a,b)=>x<a?(a-x)**2:x>b?(x-b)**2:0;
function nodeSq(q,x,y,z){return stepSq(x,q.lo[0],q.hi[0])+stepSq(y,q.lo[1],q.hi[1])+stepSq(z,q.lo[2],q.hi[2]);}
function triSq(p,t,x,y,z){
 const {a,b,c}=t,ax=p[a],ay=p[a+1],az=p[a+2],bx=p[b]-ax,by=p[b+1]-ay,bz=p[b+2]-az,cx=p[c]-ax,cy=p[c+1]-ay,cz=p[c+2]-az,ux=x-ax,uy=y-ay,uz=z-az;
 const d1=bx*ux+by*uy+bz*uz,d2=cx*ux+cy*uy+cz*uz;
 if(d1<=0&&d2<=0)return ux*ux+uy*uy+uz*uz;
 const vx=ux-bx,vy=uy-by,vz=uz-bz,d3=bx*vx+by*vy+bz*vz,d4=cx*vx+cy*vy+cz*vz;
 if(d3>=0&&d4<=d3)return vx*vx+vy*vy+vz*vz;
 const vc=d1*d4-d3*d2;
 if(vc<=0&&d1>=0&&d3<=0){const f=d1/(d1-d3);return (ux-f*bx)**2+(uy-f*by)**2+(uz-f*bz)**2;}
 const wx=ux-cx,wy=uy-cy,wz=uz-cz,d5=bx*wx+by*wy+bz*wz,d6=cx*wx+cy*wy+cz*wz;
 if(d6>=0&&d5<=d6)return wx*wx+wy*wy+wz*wz;
 const vb=d5*d2-d1*d6;
 if(vb<=0&&d2>=0&&d6<=0){const f=d2/(d2-d6);return (ux-f*cx)**2+(uy-f*cy)**2+(uz-f*cz)**2;}
 const va=d3*d6-d5*d4;
 if(va<=0&&d4-d3>=0&&d5-d6>=0){const f=(d4-d3)/(d4-d3+d5-d6);return (vx-f*(cx-bx))**2+(vy-f*(cy-by))**2+(vz-f*(cz-bz))**2;}
 const d=1/(va+vb+vc),v=vb*d,w=vc*d;
 return (ux-v*bx-w*cx)**2+(uy-v*by-w*cy)**2+(uz-v*bz-w*cz)**2;
}
function near(q,p,x,y,z,best=Infinity){
 if(nodeSq(q,x,y,z)>=best)return best;
 if(q.tris){for(const t of q.tris)best=Math.min(best,triSq(p,t,x,y,z));return best;}
 const a=q.left,b=q.right;
 return nodeSq(a,x,y,z)<nodeSq(b,x,y,z)?near(b,p,x,y,z,near(a,p,x,y,z,best)):near(a,p,x,y,z,near(b,p,x,y,z,best));
}
function xHits(q,p,y,z,hits){
 if(y<q.lo[1]||y>q.hi[1]||z<q.lo[2]||z>q.hi[2])return;
 if(!q.tris){xHits(q.left,p,y,z,hits);xHits(q.right,p,y,z,hits);return;}
 for(const {a,b,c} of q.tris){
  const uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],yy=y-p[a+1],zz=z-p[a+2],det=uy*vz-uz*vy;
  if(Math.abs(det)<1e-27)continue;
  const u=(yy*vz-zz*vy)/det,v=(uy*zz-uz*yy)/det;
  if(u<0||v<0||u+v>1)continue;
  hits.push(p[a]+u*(p[b]-p[a])+v*(p[c]-p[a]));
 }
}
export function bakeMeshSDF(input,{resolution=42,padding=3,sign='auto',weldEpsilon}={}){
 if(!Number.isInteger(resolution)||resolution<12||resolution>180||!Number.isInteger(padding)||padding<1||padding*2>=resolution-4)throw Error('Resolution 12–180; use between one and half the resolution in padding voxels');
 if(!['auto','signed','unsigned'].includes(sign))throw Error('Sign mode must be auto, signed or unsigned');
 const mesh=prepareMesh(input,{weldEpsilon}),{bounds,diagnostics,positions:p,triangles}=mesh;
 const signed=sign!=='unsigned'&&diagnostics.closedEdges;
 if(sign==='signed'&&!signed)throw Error('Signed bake needs closed manifold edges. Cap a deliberate volume or request unsigned distances.');
 const dim=bounds.max.map((v,i)=>v-bounds.min[i]),step=Math.max(...dim)/(resolution-1-2*padding);
 const origin=bounds.min.map(v=>v-padding*step),dims=dim.map(v=>Math.ceil(v/step-1e-9)+1+2*padding);
 const [nx,ny,nz]=dims,values=new Float32Array(nx*ny*nz),root=hierarchy([...triangles]);
 const eps=step*1e-8;let retries=0;
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++){
  const py=origin[1]+step*y,pz=origin[2]+step*z;let hits=[];
  if(signed){
   for(let trial=0;trial<5;trial++){
    const all=[];xHits(root,p,py+eps*(1.13+trial*3.97),pz+eps*(2.12-trial*3.73),all);all.sort((a,b)=>a-b);
    hits=all.filter((x,i)=>i===0||x-all[i-1]>eps*.25);
    if(hits.length%2===0)break;retries++;
   }
   if(hits.length%2)throw Error('An odd crossing count remained after jitter retries; use unsigned or repair the mesh.');
  }
  let u=0;
  for(let x=0;x<nx;x++){
   const px=origin[0]+step*x;while(u<hits.length&&px>hits[u])u++;
   const d=Math.sqrt(near(root,p,px,py,pz));values[k3(x,y,z,nx,ny)]=(signed&&u%2?-1:1)*d;
  }
 }
 return {version:1,values,origin,dims,step,signed,units:'input model units',bounds,diagnostics:{...diagnostics,sign,retriedRows:retries}};
}
export function sampleSDF(field,x,y,z,get){
 const [nx,ny,nz]=field.dims,[ox,oy,oz]=field.origin,s=field.step;
 const xx=clamp((x-ox)/s,0,nx-1),yy=clamp((y-oy)/s,0,ny-1),zz=clamp((z-oz)/s,0,nz-1),i=Math.floor(xx),j=Math.floor(yy),k=Math.floor(zz),
 I=Math.min(i+1,nx-1),J=Math.min(j+1,ny-1),K=Math.min(k+1,nz-1),a=xx-i,b=yy-j,c=zz-k,m=(v,w,t)=>v+(w-v)*t;
 const f=get??((u,v,w)=>field.values[k3(u,v,w,nx,ny)]);
 const l=m(m(f(i,j,k),f(I,j,k),a),m(f(i,J,k),f(I,J,k),a),b),r=m(m(f(i,j,K),f(I,j,K),a),m(f(i,J,K),f(I,J,K),a),b);
 return m(l,r,c);
}
export const signed16=(v,band)=>Math.round(clamp(v/band,-1,1)*32767);
const safeBand=(f,b)=>{const r=b??f.step*6;if(!finite(r)||r<=0)throw Error('Band must be positive in model units');return r;};
const meta=f=>({version:1,origin:[...f.origin],dims:[...f.dims],step:f.step,signed:f.signed,units:f.units});
export function packAtlasRG8(field,{band,maxTexture=4096}={}){
 band=safeBand(field,band);const [nx,ny,nz]=field.dims,tileW=nx+2,tileH=ny+2;
 let columns=Math.min(Math.ceil(Math.sqrt(nz*tileH/tileW)),Math.floor(maxTexture/tileW));
 if(columns<1)throw Error('Texture limit is too small for one slice');
 const rows=Math.ceil(nz/columns),width=columns*tileW,height=rows*tileH;
 if(height>maxTexture)throw Error('Atlas cannot fit the chosen texture limit');
 const bytes=new Uint8Array(width*height*2);
 for(let z=0;z<nz;z++)for(let y=-1;y<=ny;y++)for(let x=-1;x<=nx;x++){
  const from=k3(clamp(x,0,nx-1),clamp(y,0,ny-1),z,nx,ny),u=(z%columns)*tileW+x+1,v=Math.floor(z/columns)*tileH+y+1,q=signed16(field.values[from],band)+32768,o=(v*width+u)*2;
  bytes[o]=q&255;bytes[o+1]=q>>8;
 }
 return {...meta(field),format:'rg8-atlas',band,tileW,tileH,columns,rows,width,height,gutter:1,bytes,filter:'nearest then interpolate decoded distances'};
}
export function atlasVoxel(a,x,y,z){
 const u=z%a.columns*a.tileW+x+1,v=Math.floor(z/a.columns)*a.tileH+y+1,o=(v*a.width+u)*2;
 return ((a.bytes[o]+256*a.bytes[o+1])-32768)/32767*a.band;
}
export function sampleAtlas(a,x,y,z){return sampleSDF(a,x,y,z,(u,v,w)=>atlasVoxel(a,u,v,w));}
export function packNarrowBricks(field,{band,brickSize=6}={}){
 band=safeBand(field,band);if(!Number.isInteger(brickSize)||brickSize<2||brickSize>16)throw Error('Brick size must be 2–16');
 const [nx,ny,nz]=field.dims,[bx,by,bz]=field.dims.map(n=>Math.ceil(n/brickSize)),tables=new Int32Array(bx*by*bz),data=[],side=brickSize,V=cube(side);
 for(let z=0;z<bz;z++)for(let y=0;y<by;y++)for(let x=0;x<bx;x++){
  const block=new Int16Array(V);
  for(let c=0;c<side;c++)for(let b=0;b<side;b++)for(let a=0;a<side;a++){
   const v=field.values[k3(Math.min(nx-1,x*side+a),Math.min(ny-1,y*side+b),Math.min(nz-1,z*side+c),nx,ny)];
   block[k3(a,b,c,side,side)]=signed16(v,band);
  }
  const slot=k3(x,y,z,bx,by);
  if(block.every(v=>v===32767))tables[slot]=-1;
  else if(block.every(v=>v===-32767))tables[slot]=-2;
  else{tables[slot]=data.length;data.push(block);}
 }
 const values=new Int16Array(data.length*V);data.forEach((b,i)=>values.set(b,i*V));
 return {...meta(field),format:'r16-bricks-le',band,brickSize,brickDims:[bx,by,bz],table:tables,values,activeBricks:data.length,totalBricks:tables.length};
}
export function brickVoxel(f,x,y,z){
 const s=f.brickSize,[nx,ny]=f.brickDims,code=f.table[k3(Math.floor(x/s),Math.floor(y/s),Math.floor(z/s),nx,ny)];
 return code<0?(code===-2?-f.band:f.band):f.values[code*cube(s)+k3(x%s,y%s,z%s,s,s)]/32767*f.band;
}
export function selectZSlices(field,zIndices,{band}={}){
 band=safeBand(field,band);const [nx,ny,nz]=field.dims;
 if(!Array.isArray(zIndices)||!zIndices.length||!zIndices.every(n=>Number.isInteger(n)&&n>=0&&n<nz))throw Error('Invalid Z slice index');
 const index=[...new Set(zIndices)].sort((a,b)=>a-b),data=new Int16Array(index.length*nx*ny);
 for(let i=0;i<index.length;i++)for(let j=0;j<nx*ny;j++)data[i*nx*ny+j]=signed16(field.values[index[i]*nx*ny+j],band);
 return {...meta(field),format:'z-slices-r16-le',band,zIndices:index,zPositions:index.map(z=>field.origin[2]+z*field.step),values:data};
}
