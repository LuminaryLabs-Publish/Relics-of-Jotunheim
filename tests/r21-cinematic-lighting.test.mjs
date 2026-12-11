import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createR11Sky,cloudGLSL} from '../src/r11-sky-kit.js';
import {atmosphereRecipe,cinematicRoute,cinematicPass,routeReadability} from '../src/r9-atmosphere-kit.js';
test('cinematic route editions are opt-in and keep authored quality caps',()=>{
 const legacy=routeReadability(1),r=cinematicRoute(1);
 for(const [k,v] of Object.entries(legacy))assert.equal(r[k],v);
 assert.equal(r.edition,0);assert.equal(cinematicPass(-1),0);assert.equal(cinematicPass(17),3);
 const active=cinematicRoute(1,3);
 assert.ok(active.extension>r.extension&&active.density<r.density&&active.ambient<r.ambient);
 assert.ok(active.bankWidth>1&&active.bankHeight>1);
 assert.equal(atmosphereRecipe(1,10,'high').steps,24);
});
test('the same candidate cloud field is exported for sky and shadow use',()=>{
 assert.match(cloudGLSL,/float r11Cloud\(vec2 world,float dayClock,float tier,float cine\)/);
 const scene=new T.Scene(),sun=new T.DirectionalLight();
 sun.position.set(-9,17,-14);
 const sky=createR11Sky(scene,sun,1,5,{edition:2});
 assert.equal(sky.stats().cinematicPass,2);
 assert.equal(sky.stats().cloudWorldPlane,48);
 assert.equal(sky.dome.geometry.index.count,6);
 const camera=new T.PerspectiveCamera();sky.update(camera,300);
 assert.equal(sky.dome.material.uniforms.clock.value,300);
 assert.equal(sky.dome.material.uniforms.cine.value,2);
});
