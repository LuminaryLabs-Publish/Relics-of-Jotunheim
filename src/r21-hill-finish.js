// Continuous world-coordinate ground finish. Physics and placements remain unmodified.
import {octaveNoise,rotatedOctaveNoise} from './kit-noise.js';
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,n)=>{const t=sat((n-a)/(b-a));return t*t*(3-2*t);};
export function hillFinish(seed,x,z,{height=0,dx=0,dz=0,wet=false,bridge=false,pathDistance=99,pathWidth=1}={},pass=3){
 if(pass<=0||wet||bridge)return {lichen:0,stone:0,frost:0,tint:1};
 const slope=Math.hypot(dx,dz),hill=octaveNoise(seed^0x4e21,x*.039+7,z*.045-11,3);
 const shoulder=smooth(.28,.90,pathDistance-pathWidth);
 const micro=pass>=2?rotatedOctaveNoise(seed^0x15bf,x*.19,z*.21,3):0;
 const exposed=smooth(.18,.63,slope+.14*hill);
 const scree=smooth(.33,.85,.43+.27*hill+.25*micro)*exposed;
 const frost=pass>=3?smooth(4.5,8.1,height+hill*1.4)*smooth(-.36,.29,-dx*.68+dz*.35+micro*.30)*(.37+.38*(1-exposed))*shoulder:0;
 return {stone:exposed*.45*shoulder+(.28*scree*shoulder),lichen:(1-exposed)*smooth(.26,.77,.47+hill*.42+micro*.15)*shoulder*.60,frost,tint:1+(.09*hill+.075*micro)*shoulder};
}
export function applyHillColor(base,colors,profile){
 return base.lerp(colors.stone,profile.stone).lerp(colors.moss,profile.lichen).lerp(colors.frost,profile.frost).multiplyScalar(profile.tint);
}
