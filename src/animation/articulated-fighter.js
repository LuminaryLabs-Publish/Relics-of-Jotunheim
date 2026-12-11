// ROJ anatomical revision: one welded skinned body, adult-proportion landmarks.
// Presentation only. NexusEngine retains Actor, Motion, contact and IK ownership.
import * as THREE from 'three';
import {ANATOMY,createAnatomicalSurface} from './anatomical-surface.js';
import {createAnatomicalPose} from './anatomical-pose.js';
import {createR16PlayerSurface,projectR16PlayerLandmark} from './r16-player-variant.js';
export {solveLeg,gaitTargets} from './anatomical-pose.js';
export function createArticulatedFighter({solveIK,seed,sourceOverride,eyeFinish,motion,customEyes=false}={}){
 const source=sourceOverride??(seed==null||seed===0||seed==='0'?createAnatomicalSurface():createR16PlayerSurface(seed)),group=new THREE.Group(),bones=new Map(),all=[];
 group.name='ROJ_UnifiedAnatomicalFighter';
 for(const definition of source.bones){
  const bone=new THREE.Bone();bone.name=definition.name;
  bone.position.fromArray(definition.position);
  (definition.parent?bones.get(definition.parent):group).add(bone);
  bones.set(bone.name,bone);all.push(bone);
 }
 group.updateMatrixWorld(true);
 const skeleton=new THREE.Skeleton(all),geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(source.positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(source.normals,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(source.colors,3));
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(source.skinIndices,4));
 geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(source.skinWeights,4));
 geometry.setIndex(source.indices);geometry.computeBoundingBox();geometry.computeBoundingSphere();
 const material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.83});
 const skin=new THREE.SkinnedMesh(geometry,material);
 skin.name='ROJ_ContinuousSkin';skin.frustumCulled=false;skin.castShadow=true;skin.receiveShadow=true;
 group.add(skin);skin.bind(skeleton);
 // Only the inset eyeballs are separate. Skin, fingers, feet, scalp and clothing
 // color share one manifold surface: no overlapping collars or z-fighting seams.
 const sclera=new THREE.MeshStandardMaterial({color:0x99958e,roughness:.55});
 const iris=new THREE.MeshStandardMaterial({color:eyeFinish??0x48392c,roughness:eyeFinish?.34:.6});
 if(customEyes){sclera.dispose();iris.dispose();}
 if(!customEyes)for(const s of [-1,1]){
  for(const [position,scale,mat] of [
   [[s*.045,2.017,-.099],[.020,.010,.014],sclera],
   [[s*.045,2.017,-.113],[.008,.008,.0035],iris],
  ]){
   const eye=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat);
   const neutral=source.map?source.map.project(...position):source.variant?projectR16PlayerLandmark(source.variant,...position):position;
   eye.position.set(neutral[0],neutral[1]-(source.fit?.headY??ANATOMY.headY),neutral[2]);
   const faceScale=source.map?source.recipe.axes.faceWidth*source.map.frame:null;
   eye.scale.fromArray(faceScale?scale.map(v=>v*faceScale):source.variant?[scale[0]*source.variant.headWidthScale,scale[1]*source.variant.scales.at(-1),scale[2]*source.variant.depths.at(-1)]:scale);bones.get('head').add(eye);
  }
 }
 const animator=createAnatomicalPose({solveIK,motion,...(source.fit?{rig:source.bones,fit:source.fit}:{})});
 function apply(pose){
  for(const [name,value] of Object.entries(pose)){
   const bone=bones.get(name);bone.position.fromArray(value.position);
   bone.rotation.set(...value.rotation);
  }
 }
 function update(input){apply(animator.update(input));}
 function reset(){animator.reset();apply(animator.getPose());}
 return {scene:group,update,reset,bones,skeleton,jointCount:all.length,
  mesh:skin,anatomyVersion:ANATOMY.version,playerVariant:source.variant??null};
}
