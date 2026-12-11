// Deterministic, smoothly interpolated noise. Give each semantic feature its own channel.
const cell=(s,x,y)=>{let h=s^Math.imul(x,374761393)^Math.imul(y,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/2147483648-1;};
const smooth=t=>t*t*t*(t*(t*6-15)+10), mix=(a,b,t)=>a+(b-a)*t;
export function octaveNoise(seed,x,y,octaves=4){
 let sum=0,weight=0,a=1;
 for(let i=0;i<Math.min(6,Math.max(1,octaves));i++){
  const ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy),s=(seed+Math.imul(i,0x9e3779b9))|0;
  sum+=a*mix(mix(cell(s,ix,iy),cell(s,ix+1,iy),fx),mix(cell(s,ix,iy+1),cell(s,ix+1,iy+1),fx),fy);
  weight+=a;a*=.51;x=x*2.07+7.3;y=y*2.07-11.7;
 }
 return sum/weight;
}
// Decouple fine relief from world-aligned noise cells while preserving absolute
// coordinates, seed stability, and all existing public recipe outputs.
export function rotatedOctaveNoise(seed,x,z,octaves=3){
 const c=.819152044289,s=.573576436351;
 return octaveNoise(seed,c*x-s*z+5.17,s*x+c*z-8.39,octaves);
}
export const spruceControls={octaves:[1,6,4,1],shape:[0,1,.78,.01],roughness:[0,1,.56,.01],snow:[0,1,.46,.01]};
export function spruceSettings(input={}){
 return Object.fromEntries(Object.entries(spruceControls).map(([k,[a,b,d,step]])=>{
  const v=Number(input[k]??d),n=Number.isFinite(v)?Math.min(b,Math.max(a,v)):d;
  return [k,step===1?Math.round(n):+n.toFixed(2)];
 }));
}
export function reviewSeeds(){
 return Array.from({length:100},(_,i)=>{
  const seed=(3083+Math.imul(i,2654435761))>>>0;
  const u=(offset)=>.5+.5*cell(seed,offset,13);
  const controls=spruceSettings({octaves:1+Math.floor(6*u(0)),shape:u(1),roughness:u(2),snow:u(3)});
  // Explicit extremes complement the random sweep.
  if(i===0)Object.assign(controls,{octaves:1,shape:0,roughness:0,snow:0});
  if(i===99)Object.assign(controls,{octaves:6,shape:1,roughness:1,snow:1});
  return {seed,controls};
 });
}
export function r7SpruceSeeds(){
 return reviewSeeds().map(({seed,controls})=>({seed:(seed^0x57301fbd)>>>0,controls}));
}
