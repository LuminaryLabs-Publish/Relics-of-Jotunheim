import fs from 'node:fs';
import * as T from 'three';
import {grassFiberAtlas,grassFamilies} from '../src/r14-grass-kit.js';
import {mountGrass} from '../src/expedition-surface.js';
const d=JSON.parse(fs.readFileSync('public/expedition/content.json')),rows=[];
for(const [i,r] of d.regions.entries())for(const quality of ['balanced','low']){
 const m=mountGrass(new T.Group(),r.grass,{routes:r.routes,quality});
 rows.push({region:i,baselineTriangles:r.grass.reduce((n,p)=>n+10*grassFamilies[p.type].n,0),...m.stats()});
}
const n=128,data=grassFiberAtlas(n);let cross=0,along=0,top=0,bottom=0,st=0,sb=0;
for(let z=2;z<n-2;z++)for(let x=2;x<n-2;x++){
 const i=(z*n+x)*4;cross+=Math.abs(data[i]-data[i+4]);along+=Math.abs(data[i]-data[i+4*n]);
 if(z>n*.85){top+=data[i+2];st++;}if(z<n*.15){bottom+=data[i+2];sb++;}
}
const receipt={scope:'Triangle count at authored spawn, not FPS',atlas:{size:128,cross,along,ratio:cross/along,averageTipDry:top/st,averageRootDry:bottom/sb},rows};
fs.mkdirSync('artifacts/r14-grass',{recursive:true});
fs.writeFileSync('artifacts/r14-grass/texture-and-tier.json',JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify(receipt));
