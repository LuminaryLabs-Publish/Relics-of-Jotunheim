import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createGrassBladeGeometry,grassFamilies,grassFiberAtlas,createGrassMaterial} from '../src/r14-grass-kit.js';
import {mountGrass} from '../src/expedition-surface.js';

test('each family has fitted blade strips with a buried root and one tapered terminal across tiers',()=>{
 for(const [family,{n}] of Object.entries(grassFamilies)){
  const close=createGrassBladeGeometry(family), far=createGrassBladeGeometry(family,{tier:'far'});
  assert.equal(close.index.count/3,n*30);assert.equal(far.index.count/3,n*5);
  for(const geom of [close,far]){
   const p=geom.attributes.position, uv=geom.attributes.uv;
   assert.equal(geom.userData.leaves.length,n);
   for(const info of geom.userData.leaves){
    assert.equal(p.getY(info.origin),0);assert.equal(uv.getY(info.origin),0);
    assert.equal(uv.getY(info.tip),1);assert.ok(Math.abs(p.getY(info.tip)-info.height*.87)<1e-7);
   }
   assert.ok(Array.from(geom.attributes.normal.array).every(Number.isFinite));
  }
 }
});
test('packed atlas is deterministic, directionally striated, and dries toward tips',()=>{
 const n=128,data=grassFiberAtlas(n),flat=grassFiberAtlas(n);
 assert.deepEqual(data,flat);
 let cross=0,along=0,dryTop=0,dryBottom=0;
 for(let z=2;z<n-2;z++)for(let x=2;x<n-2;x++){
  const i=(z*n+x)*4;
  cross+=Math.abs(data[i]-data[i+4]);along+=Math.abs(data[i]-data[i+4*n]);
  if(z>n*.85)dryTop+=data[i+2];
  if(z<n*.15)dryBottom+=data[i+2];
 }
 assert.ok(cross>along*2);assert.ok(dryTop>dryBottom*3);
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
 createGrassMaterial().onBeforeCompile(shader);
 assert.ok(shader.fragmentShader.includes('fwidth(bladeUv.x)'));
 assert.ok(shader.fragmentShader.includes('roughnessFactor=mix(.81,grain.g'));
 assert.equal(shader.uniforms.rojGrassAtlas.value.generateMipmaps,true);
});
test('render tier changes keep authored plants, no per-frame reupload, and stay within triangle limits',()=>{
 const root=new T.Group(),plants=Array.from({length:100},(_,i)=>({type:'tundra-fescue',x:i*2,z:8,y:1,scale:1,yaw:0,tint:1}));
 const mounted=mountGrass(root,plants),initial=mounted.stats();
 assert.equal(initial.near+initial.far,100);assert.ok(initial.triangles<7000);
 mounted.tick(.01,.01,.02);assert.equal(mounted.stats().uploads,initial.uploads);
 mounted.tick(.02,180,8);assert.equal(mounted.stats().near+mounted.stats().far,100);
 let seen=[];const m=new T.Matrix4(),p=new T.Vector3();
 for(const mesh of root.children){
  for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);seen.push(p.x);assert.equal(p.y,1);}
 }
 assert.deepEqual(seen.sort((a,b)=>a-b),plants.map(a=>a.x));
});
