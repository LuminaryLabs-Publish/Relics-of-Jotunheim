import {ease} from './jaw-hinge-kit.mjs';
export const throatBand=Object.freeze({from:-87,to:27,skullPort:-87,ownership:'cranial exterior'});
// Distinct cheek sling around the hinge and paired lower-throat tendons.
export function shapeCheek(x,y,z,a,g,station=z){
 const v=station,back=ease((v+87)/36),front=1-ease((v+8)/38);
 const side=Math.abs(Math.cos(a)),belly=Math.max(0,-Math.sin(a));
 const hinge=Math.exp(-((v+48)**2)/585)*back*front;
 const crossing=(v+44)*.055+belly*3.1;
 const compressed=(.5+.5*Math.cos(crossing))**3;
 const muscle=hinge*(2.1+5.7*g)*side**2;
 const folds=hinge*compressed*belly**3*(.37+2.25*g);
 const collar=ease((v+87)/36)*(1-ease((v+62)/30));
 return [x+Math.sign(x)*muscle,y-folds-4.1*collar*belly**2,z];
}

// Cranial surface planes. Volumes are keyed to model-space stations and angular
// sectors, so color is not responsible for the reptile's skull silhouette.
export function shapeCranialPlanes(point,a,station){
 if(station<-59)return point;
 const fade=Math.min(1,Math.max(0,(station+59)/29)), x=Math.abs(Math.cos(a)), y=Math.max(0,Math.sin(a));
 const bump=(v,center,width)=>Math.exp(-((v-center)*(v-center))/(width*width));
 const brow=bump(station,2,23)*bump(x,.67,.20)*y;
 const temple=bump(station,-25,18)*bump(x,.86,.15)*y;
 const muzzle=bump(station,29,20)*bump(x,.34,.33)*y;
 return [point[0]+Math.sign(point[0])*fade*(2.1*brow-3.5*temple),point[1]+fade*(5.9*brow-4.1*temple+2.7*muzzle),point[2]];
}
