import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createR11Sky} from '../src/r11-sky-kit.js';
import {r12VolumeBudget} from '../src/r11-render-profile.js';
import {routeReadability} from '../src/r9-atmosphere-kit.js';
import {inspectR11Water} from '../src/r11-water-kit.js';

test('sky is projection-independent geometry drawn in two triangles; cloud time does not jump at old wrap point',()=>{
 const scene=new T.Scene(), sun=new T.DirectionalLight(0xffffff,1);
 sun.position.set(-9,16,8);scene.add(sun);
 const sky=createR11Sky(scene,sun,0,5);
 const camera=new T.PerspectiveCamera(48,2,.09,255);camera.position.set(-24,30,-21);camera.lookAt(30,40,6);
 sky.update(camera,1199.9);const a=sky.dome.material.uniforms.clock.value;
 camera.far=415;camera.updateProjectionMatrix();sky.update(camera,1200.1);
 assert.ok(Math.abs(sky.dome.material.uniforms.clock.value-a-.2)<1e-8);
 assert.equal(sky.dome.geometry.index.count/3,2);
 assert.equal(sky.dome.material.depthWrite,false);
 assert.equal(sky.dome.material.depthTest,false);
 assert.deepEqual(sky.dome.material.uniforms.clipToEye.value.elements,camera.projectionMatrixInverse.elements);
 assert.deepEqual(sky.dome.material.uniforms.eyeWorld.value.elements,camera.matrixWorld.elements);
});
test('low keeps volume integration but drops expensive contact and aerosol terms',()=>{
 const low=r12VolumeBudget('low'), balanced=r12VolumeBudget(), high=r12VolumeBudget('high');
 assert.ok(low.steps>0);
 assert.ok(low.steps*low.scale**2 < balanced.steps*balanced.scale**2*.25);
 assert.ok(high.steps*high.scale**2 > balanced.steps*balanced.scale**2);
 assert.equal(low.contact,0);assert.equal(low.detail,0);assert.ok(balanced.contact>0);
 for(let i=0;i<6;i++){const p=routeReadability(i);assert.ok(p.density<1&&p.density>.8&&p.extension>=2.9);}
});
test('water preserves the near animation while attenuating distant slope',()=>{
 const p={x:-50,z:29.5,depth:.61,pass:5,quality:'high'};
 assert.notEqual(inspectR11Water({...p,time:0}).virtualHeight,inspectR11Water({...p,time:.3}).virtualHeight);
 assert.deepEqual(inspectR11Water({...p,footprint:2}).slope.map(Math.abs),[0,0]);
});
