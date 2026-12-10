import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {authorThicket,thicketTravel,trailEdge,thicketBiomes} from '../src/thicket-placement-kit.js';
import {forestSpruce,shrubGeometry} from '../src/thicket-mesh-kit.js';
import {surface} from '../factory-roJ/expedition-kits.mjs';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {createGameEngine} from '../src/engine.js';
const regions=JSON.parse(fs.readFileSync('public/expedition/content.json')).regions;
const r7=JSON.parse(fs.readFileSync('public/expedition/r7-placements.json')).regions;
const r8=JSON.parse(fs.readFileSync('public/expedition/r8-thicket.json'));
test('three dense forest biomes preserve all 36 authored route centerlines, shrines and camp',()=>{
 for(const r of regions){
  const G=(x,z)=>surface(r.terrain,x,z),p=r8[r.id],travel=thicketTravel(r,p),isForest=thicketBiomes.includes(r.id);
  assert.deepEqual(authorThicket(r,r7[r.id],G),p);
  assert.equal(travel(0,0),1);
  if(isForest){
   assert.ok(p.trees.length>600&&p.shrubs.length>2200);
   assert.ok(p.shrubs.filter(o=>travel(o.x,o.z)<.45).length>p.shrubs.length*.88);
  }else assert.equal(p.trees.length+p.shrubs.length,0);
  for(const row of [...p.trees,...p.shrubs]){
   assert.ok(trailEdge(row.x,row.z,r.routes)>row.radius);
   assert.ok(row.y<=G(row.x,row.z)-.025*row.scale);
   assert.ok(row.y+.30*row.scale>G(row.x,row.z));
   assert.ok(r.sites.every(s=>Math.hypot(s.x-row.x,s.z-row.z)>4.6+row.radius));
   assert.ok(travel(row.x,row.z)>=.149);
  }
  for(const route of r.routes)for(let k=1;k<route.points.length;k++){
   const a=route.points[k-1],b=route.points[k];
   for(let j=0;j<=8;j++)assert.equal(travel(a[0]+(b[0]-a[0])*j/8,a[2]+(b[2]-a[2])*j/8),1);
  }
  for(const site of r.sites)assert.equal(travel(site.x,site.z),1);
 }
});
test('both LODs of each procedural spruce and shrub recipe are finite and fit authored bounds',()=>{
 for(const [fn,n,radius] of [[forestSpruce,10,1.19],[shrubGeometry,15,.86]])for(let i=0;i<n;i++){
  const a=fn(i),b=fn(i,true);
  assert.ok(b.index.count<a.index.count*.6);
  for(const m of [a,b]){
   const p=m.attributes.position;assert.ok(p.array.every(Number.isFinite));
   assert.ok(m.attributes.normal.array.every(Number.isFinite));
   for(let j=0;j<p.count;j++)assert.ok(Math.hypot(p.getX(j),p.getZ(j))<radius);
   m.dispose();
  }
 }
});
test('native movement slows in brush but maintains an escape pace',()=>{
 const sample=()=>({groundHeight:0,normal:{x:0,y:1,z:0},surface:{traction:.9,stability:1,impactHardness:.57}});
 function move(f,sprint){
  const p=createPlayerMotion(createGameEngine(),{sample,boundaryRadius:91,travelFactor:()=>f});
  for(let i=0;i<180;i++)p.tick({forward:true,sprint},1/60);
  return Math.abs(p.getState().z);
 }
 assert.ok(move(1,false)>7);
 assert.ok(move(.15,false)>1&&move(.15,false)<move(1,false)*.24);
 assert.ok(move(.15,true)<move(1,true)*.24);
});
