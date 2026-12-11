import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createAnatomicalSurface} from '../src/animation/anatomical-surface.js';
import {bindMap,createCharacterSurface} from '../src/character-kit/surface.js';
import {growthFixture} from '../src/character-kit/growth-fixture.js';
import {resolveCharacterRecipe} from '../src/character-kit/recipe.js';

const base=createAnatomicalSurface({spacing:.0195}),fq=growthFixture();
function transverse(source,from,to,maxX=Infinity){
 let xmax=0,zhi=-1,zlo=1;
 for(let i=0;i<base.positions.length;i+=3){
  const xx=Math.abs(base.positions[i]),y=base.positions[i+1];if(y<from||y>to||xx>maxX)continue;
  xmax=Math.max(xmax,Math.abs(source.positions[i]));
  zhi=Math.max(zhi,source.positions[i+2]);zlo=Math.min(zlo,source.positions[i+2]);
 }
 return {width:xmax*2,depth:zhi-zlo};
}
const left='l_upper_arm',right='r_upper_arm';
function spineBand(s){
 const ref=s.map.Y;
 const hips=transverse(s,1.016,1.079,.30),waist=transverse(s,1.212,1.265,.279),rib=transverse(s,1.455,1.514,.29),shoulder=transverse(s,1.622,1.682,.48);
 const world=new Map();for(const b of s.bones){const p=world.get(b.parent)??[0,0,0];world.set(b.name,b.position.map((x,i)=>x+p[i]));}
 return {height:s.fit.height,profile:s.recipe.proportionModel,shoulder,waist,rib,hips,outerShoulderToWaist:shoulder.width/waist.width,shoulderJointSpan:world.get(left)[0]-world.get(right)[0],
 trunkSpan:ref(1.827)-ref(1.04),legSpan:ref(1.04)-ref(.10),upperLeg:s.fit.upperLeg,lowerLeg:s.fit.lowerLeg};
}
const m={};for(const row of fq)m[row.id]=spineBand(createCharacterSurface(row.recipe,{baseOverride:base}));
assert.ok(m.balanced.outerShoulderToWaist<m.original.outerShoulderToWaist*.91);
assert.ok(m.balanced.shoulderJointSpan+0.04<m.original.shoulderJointSpan);
assert.ok(m.fuller.rib.depth>m.balanced.rib.depth*1.10);
assert.ok(m.longer.trunkSpan>m.balanced.trunkSpan*1.05);
assert.ok(m.longer.legSpan<m.balanced.legSpan);
for(const p of Object.values(m))assert.ok(Math.abs(p.height-1.8)<.0001);
const variants=[];
for(let seed=1;seed<=100;seed++){
 const r=resolveCharacterRecipe({lineage:'human',seed,axes:{trunkFill:.83+.44*((seed*31%100)/100),limbFill:.80+.45*((seed*37%100)/100),trunkLength:.85+.31*((seed*43%100)/100)}});
 const s=createCharacterSurface(r,{baseOverride:base});
 assert.ok(s.positions.every(Number.isFinite)&&s.normals.every(Number.isFinite));
 assert.equal(s.bones.length,22);assert.strictEqual(s.indices,base.indices);
 const map=bindMap(r);let minDX=Infinity;
 for(let y=.02;y<1.86;y+=.083)for(let x=.008;x<.55;x+=.025){
  const dx=(map.project(x+.001,y,-.1)[0]-map.project(x,y,-.1)[0])/.001;
  minDX=Math.min(minDX,dx);
 }assert.ok(minDX>0,seed+' nonmonotone X: '+minDX);
 for(let y=0;y<2.19;y+=.034)assert.ok(map.Y(y+.004)>map.Y(y));
 assert.ok(s.fit.upperLeg>.21&&s.fit.lowerLeg>.20);variants.push({seed,minDX,height:s.fit.height});
}
await mkdir('artifacts/r19',{recursive:true});
await writeFile('artifacts/r19/growth-audit.json',JSON.stringify({beforeAfter:m,seededBuilds:variants.length,variants,measurement:'Mesh bounds sampled across matching neutral bind regions; arm excluded from torso bands. Not anthropometric measurements of people.'},null,2)+'\n');
console.log(JSON.stringify(m,null,2));
