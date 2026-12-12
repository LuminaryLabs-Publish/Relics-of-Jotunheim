import {T as THREE} from './three.module-C0lSiERE.js';
const margin=.10,minimumCameraDistance=128;
const corner=new THREE.Vector3();

// Test the complete visible convex camera volume against the four UV clipping
// planes used by the stock shadow shader. Do not rely on the light depth near
// plane: the shader has no lower-Z rejection for an otherwise sampleable UV.
export function inspectShadowReceivers(camera,worldToShadow) {
 if(!(camera?.isPerspectiveCamera||camera?.isOrthographicCamera)||camera.reversedDepth||
    !(camera.near>0)||!Number.isFinite(camera.far)||!camera.projectionMatrixInverse||
    !worldToShadow||!camera.matrixWorld||camera.coordinateSystem!==2000)return null;
 const a=worldToShadow.elements;
 if(!a?.every(Number.isFinite)||Math.abs(a[3])+Math.abs(a[7])+Math.abs(a[11])>1e-9||Math.abs(a[15]-1)>1e-9)return null;
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 for(const z of [-1,1])for(const x of [-1,1])for(const y of [-1,1]){
  corner.set(x,y,z).unproject(camera).applyMatrix4(worldToShadow);
  if(!Number.isFinite(corner.x)||!Number.isFinite(corner.y))return null;
  x0=Math.min(x0,corner.x);y0=Math.min(y0,corner.y);x1=Math.max(x1,corner.x);y1=Math.max(y1,corner.y);
 }
 const reason=x1<-margin?'left':x0>1+margin?'right':y1<-margin?'bottom':y0>1+margin?'top':null;
 return {uv:[x0,x1,y0,y1],separated:!!reason,axis:reason,margin};
}
export function installNoReceiverShadowRefresh({shadowMap,scene,sun,onReturn}) {
 if(typeof shadowMap?.render!=='function'||!sun?.isDirectionalLight)return null;
 const base=shadowMap.render;
 let held=false,lastKey=null,lastMap=null,skips=0,resumes=0,checks=0,late=null;
 function key(){
  const shadow=sun.shadow;
  return [sun.matrixWorld.elements,sun.target.matrixWorld.elements,shadow.camera.projectionMatrix.elements,shadow.matrix.elements,
   shadow.mapSize.x,shadow.mapSize.y,shadow.normalBias].flat().join(',');
 }
 function render(lights,world,camera){
  if(world!==scene||!shadowMap.enabled)return base.apply(this,arguments);
  const sh=sun.shadow;
  const eligible=Array.isArray(lights)&&lights.length===1&&lights[0]===sun&&
    shadowMap.autoUpdate===false&&sh?.camera?.isOrthographicCamera&&sh.camera.coordinateSystem===2000;
  const signature=eligible?key():null;
  const retained=eligible&&sh.map&&sh.map===lastMap&&signature===lastKey;
  const eye=camera?.matrixWorld?.elements,t=sun.target.matrixWorld.elements;
  const remote=eye&&Math.hypot(eye[12]-t[12],eye[14]-t[14])>=minimumCameraDistance;
  const overlap=retained&&remote?inspectShadowReceivers(camera,sh.matrix):null;
  ++checks;late=overlap;
  if(overlap?.separated){
    if(shadowMap.needsUpdate){held=true;skips++;shadowMap.needsUpdate=false;}
    return;
  }
  if(held){
    // A newly relevant or uncertain camera must not consume the held map.
    if(!Array.isArray(lights)||!lights.includes(sun))return base.apply(this,arguments);
    shadowMap.needsUpdate=true;sh.needsUpdate=true;held=false;resumes++;onReturn?.();
  }
  const willRender=eligible&&shadowMap.needsUpdate&&(sh.autoUpdate||sh.needsUpdate);
  const result=base.apply(this,arguments);
  if(willRender&&sh.map){lastKey=key();lastMap=sh.map;}
  return result;
 }
 shadowMap.render=render;
 return {stats:()=>({held,skips,resumes,checks,late}),dispose(){if(shadowMap.render===render)shadowMap.render=base;}};
}
