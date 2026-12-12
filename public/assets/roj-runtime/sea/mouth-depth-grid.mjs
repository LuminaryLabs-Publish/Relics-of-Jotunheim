// Runtime: precompute the stable open-mouth fit once, front-to-back in model
// coordinates. Native QA can reuse this marcher at other poses in world space.
export const MOUTH_DEPTH_GRID=15, DEPTH_RANGE=190;
const clamp=x=>Math.max(0,Math.min(1,x));
export function castMouthDepth(T,serpent,{size=MOUTH_DEPTH_GRID,pad=1.06}={}){
 const a=serpent.aperture(),halfX=a.halfWidth*.89*pad,halfY=(a.yMax-a.yMin)*.5*.92*pad;
 const texture=new Uint8Array(size*size*4),rays=[];
 const cast=new T.Raycaster(),axis=new T.Vector3(0,0,-1),o=new T.Vector3(),tmp=new T.Vector3(),inv=new T.Matrix4();
 serpent.root.updateMatrixWorld(true);inv.copy(serpent.root.matrixWorld).invert();axis.transformDirection(serpent.root.matrixWorld);
 const scale=new T.Vector3().setFromMatrixScale(serpent.root.matrixWorld).x;
 const maxDistance=250*scale;
 for(let i=0;i<size;i++)for(let j=0;j<size;j++){
  const ix=(i+.5)/size*2-1,iz=(j+.5)/size*2-1;
  const origin=[a.x+halfX*ix,a.centerY-halfY*iz,100];
  o.fromArray(origin);serpent.root.localToWorld(o);cast.set(o,axis);cast.far=maxDistance;
  const hits=cast.intersectObject(serpent.lining,false),hit=hits[0];
  const firstIsMouth=hit&&hit.uv&&hit.uv.x>=.394;
  const local=hit?tmp.copy(hit.point).applyMatrix4(inv).toArray():null;
  const inside=firstIsMouth&&local[2]<39.5;
  const depth=inside?clamp((34-local[2])/DEPTH_RANGE):0;
  const off=(j*size+i)*4;
  texture[off]=inside?255:0;texture[off+1]=Math.round(depth*255);
  texture[off+2]=inside?Math.round(255*(hit.uv?.x??0)):0;texture[off+3]=255;
  rays.push({ix,iz,r:Math.hypot(ix,iz),inside:!!inside,depth:depth*DEPTH_RANGE,local,world:hit?.point?.toArray()??null});
 }
 const paint=new T.DataTexture(texture,size,size,T.RGBAFormat);
 paint.magFilter=T.LinearFilter;paint.minFilter=T.LinearFilter;paint.generateMipmaps=false;paint.needsUpdate=true;
 return {size,pad,paint,texture,halfX,halfY,rays};
}
export function readMouthDepth(map,x,y){
 if(!map)return {mask:1,depth:DEPTH_RANGE};
 const n=map.size,X=clamp(.5+x*.5/map.pad)*n-.5,Y=clamp(.5+y*.5/map.pad)*n-.5;
 const get=(i,j,c)=>map.texture[(Math.max(0,Math.min(n-1,j))*n+Math.max(0,Math.min(n-1,i)))*4+c]/255;
 const x0=Math.floor(X),y0=Math.floor(Y),u=X-x0,v=Y-y0;
 function c(k){const a=get(x0,y0,k)*(1-u)+get(x0+1,y0,k)*u,b=get(x0,y0+1,k)*(1-u)+get(x0+1,y0+1,k)*u;return a*(1-v)+b*v;}
 return {mask:c(0),depth:c(1)*DEPTH_RANGE};
}
