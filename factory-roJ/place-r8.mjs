import fs from 'node:fs';
import {surface} from './expedition-kits.mjs';
import {authorThicket,thicketTravel,trailEdge} from '../src/thicket-placement-kit.js';
const regions=JSON.parse(fs.readFileSync('public/expedition/content.json')).regions;
const patch=JSON.parse(fs.readFileSync('public/expedition/r7-placements.json')).regions;
const out={},proof={};
for(const r of regions){
 const result=out[r.id]=authorThicket(r,patch[r.id],(x,z)=>surface(r.terrain,x,z));
 const travel=thicketTravel(r,result);let min=1,slow=0,tight=null;
 for(let x=-65;x<65;x+=.8)for(let z=-65;z<65;z+=.8){
  const m=travel(x,z);if(m<.44)slow++;if(m<min){min=m;tight={x:+x.toFixed(3),z:+z.toFixed(3)};}
 }
 proof[r.id]={trees:result.trees.length,shrubs:result.shrubs.length,minTravel:min,slowSampleCells:slow,tight};
}
fs.writeFileSync('public/expedition/r8-thicket.json',JSON.stringify(out));
fs.mkdirSync('artifacts/r8',{recursive:true});fs.writeFileSync('artifacts/r8/placement.json',JSON.stringify(proof,null,2));
console.log(proof);
