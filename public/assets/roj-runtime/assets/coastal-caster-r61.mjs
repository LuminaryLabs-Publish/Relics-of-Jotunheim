import {T as THREE} from './three.module-C0lSiERE.js';
export const COASTAL_CASTER_RULE=Object.freeze({minimumTargetDistance:256,envelopeRadius:32});
/**
 * Keep the one generated expedition hero out of a distant orthographic shadow
 * map whose padded world envelope the character cannot touch. Do not modify
 * camera rendering, the shadow map position, map resolution, schedule or
 * material. Nonmatching lights and other roster geometry keep default behavior.
 */
export function installCoastalCasterCull({shadowMap,scene,sun,readHero}) {
 if(typeof shadowMap?.render!=='function'||!sun?.isDirectionalLight||typeof readHero!=='function')return null;
 const base=shadowMap.render,protection=new THREE.Sphere(new THREE.Vector3(),COASTAL_CASTER_RULE.envelopeRadius);
 const target=new THREE.Vector3(),view=new THREE.Matrix4(),frustum=new THREE.Frustum();
 let skipped=0,passes=0,kept=0;
 function shadowPass(lights,world,viewCamera){
  if(world!==scene||!shadowMap.enabled||(!shadowMap.autoUpdate&&!shadowMap.needsUpdate)||
     !Array.isArray(lights)||lights.length!==1||lights[0]!==sun||!sun.shadow?.camera?.isOrthographicCamera||
     (!sun.shadow.autoUpdate&&!sun.shadow.needsUpdate))return base.apply(this,arguments);
  const hero=readHero();
  if(!hero?.visible)return base.apply(this,arguments);
  passes++;hero.getWorldPosition(protection.center);sun.target.getWorldPosition(target);
  if(!Number.isFinite(protection.center.x)||!Number.isFinite(protection.center.y)||!Number.isFinite(protection.center.z)||
     Math.hypot(protection.center.x-target.x,protection.center.z-target.z)<COASTAL_CASTER_RULE.minimumTargetDistance){
    kept++;return base.apply(this,arguments);
  }
  sun.shadow.updateMatrices(sun);
  const sc=sun.shadow.camera;
  view.multiplyMatrices(sc.projectionMatrix,sc.matrixWorldInverse);
  frustum.setFromProjectionMatrix(view,sc.coordinateSystem,sc.reversedDepth);
  if(frustum.intersectsSphere(protection)){kept++;return base.apply(this,arguments);}
  const restore=[];
  hero.traverse(o=>{if(o.isMesh&&o.castShadow){restore.push(o);o.castShadow=false;}});
  skipped+=restore.length;
  try{return base.apply(this,arguments);}
  finally{for(const o of restore)o.castShadow=true;}
 }
 shadowMap.render=shadowPass;
 return {stats:()=>({passes,kept,skipped}),dispose(){if(shadowMap.render===shadowPass)shadowMap.render=base;}};
}
