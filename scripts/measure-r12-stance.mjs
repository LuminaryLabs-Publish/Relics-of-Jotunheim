import {execFileSync} from 'node:child_process';
import {writeFileSync,mkdirSync} from 'node:fs';
import {createAnatomicalPose} from '../src/animation/anatomical-pose.js';

const base=process.env.ROJ_R11_REF??'efda8bde27167f977918dde8e4422f69e90e1e67';
const href=new URL('../src/animation/anatomical-surface.js',import.meta.url).href;
const old=execFileSync('git',['show',base+':src/animation/anatomical-pose.js'],{encoding:'utf8'})
 .replace("'./anatomical-surface.js'",JSON.stringify(href));
const baseline=(await import('data:text/javascript;base64,'+Buffer.from(old).toString('base64'))).createAnatomicalPose;

function measure(make){
 const poseKit=make(),last=[null,null],travel=[0,0],count=[0,0];
 for(let i=0;i<180;i++){
  const z=-i*3.1/60;
  const pose=poseKit.update({state:{x:0,y:0,z,heading:0,vx:0,vz:-3.1,grounded:true},dt:1/60,action:'walk',sample:()=>0});
  for(const [j,side] of ['l','r'].entries()){
   const a=pose[side+'_thigh'].rotation[0],b=pose[side+'_shin'].rotation[0];
   const y=pose.pelvis.position[1]-.04-.48*Math.cos(a)-.46*Math.cos(a+b);
   const world=z-.48*Math.sin(a)-.46*Math.sin(a+b);
   if(y<.12&&last[j]?.y<.12&&i>20){travel[j]+=Math.abs(world-last[j].world);count[j]++;}
   last[j]={world,y};
  }
 }
 return {stanceSampleCount:count,stanceMeanTravelPerTick:travel.map((d,j)=>d/count[j])};
}
const report={kind:'synthetic flat-ground procedural stance, not measured from captured video',baseline:base,rateHz:60,speedMetersPerSecond:3.1,
 sampleRule:'Adjacent ankle samples both below 0.12 m after initial 20 ticks; populations can differ by pose.',
 r11:measure(baseline),r12:measure(createAnatomicalPose)};
mkdirSync('artifacts/r12-player',{recursive:true});
writeFileSync('artifacts/r12-player/stance-benchmark.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
