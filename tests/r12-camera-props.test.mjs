import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createCameraPropClearance} from '../src/r12-camera-props.js';

function fixture(){
 const group=new T.Group();group.position.set(-5,1,2);
 const solid=new T.InstancedMesh(new T.BoxGeometry(2,3,2),new T.MeshBasicMaterial(),2);
 solid.setMatrixAt(0,new T.Matrix4().makeTranslation(2,1,-1));
 solid.setMatrixAt(1,new T.Matrix4().makeTranslation(18,1,10));
 group.add(solid);return {solid,guard:createCameraPropClearance(T,[solid])};
}
test('normal camera can hit a transformed prop but stays unrestricted along a clear segment',()=>{
 const {guard}=fixture(), o=new T.Vector3(-7,2,1);
 assert.ok(Math.abs(guard.near(o,new T.Vector3(0,2,1))-2.78)<1e-9);
 assert.equal(guard.near(o,new T.Vector3(-7,2,-1)),Infinity);
 assert.equal(guard.near(new T.Vector3(-3,2,1),new T.Vector3(0,2,1)),Infinity);
});
test('capture clearance raises a close lens smoothly without moving the rock or changing aim',()=>{
 const {guard,solid}=fixture(), aim=new T.Vector3(1,3,1), point=new T.Vector3(-3,2,1);
 const before=solid.instanceMatrix.array.slice();
 assert.equal(guard.clearEye(point,aim),point);
 assert.ok(point.y>=3.8);
 assert.deepEqual(aim.toArray(),[1,3,1]);assert.deepEqual(solid.instanceMatrix.array,before);assert.equal(solid.visible,true);
 let last=null;
 for(let x=-8;x<1;x+=.01){
  const eye=guard.clearEye(new T.Vector3(x,2,1),aim);
  if(last!==null)assert.ok(Math.abs(last-eye.y)<.08);
  last=eye.y;
 }
});
