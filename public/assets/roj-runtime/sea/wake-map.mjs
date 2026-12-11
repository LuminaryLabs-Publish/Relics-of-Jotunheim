export const WAKE_TAPS=8, WAKE_INTERVAL=.62, BOW_WATERLINE=7.25;
export function createWakeTrail(){
 const data=new Float32Array(4*WAKE_TAPS),history=[];
 let sample=null,last=-Infinity,changes=0;
 function clear(){history.length=0;data.fill(0);sample=null;last=-Infinity;changes++;}
 function update(t,{x,z,heading,speed,active}){
  if(![t,x,z,heading,speed].every(Number.isFinite))return false;
  if(sample&&(t<sample.t||Math.hypot(x-sample.x,z-sample.z)>48))clear();
  sample={t,x,z,heading,speed:active?Math.max(0,Math.min(16,speed)):0};
  if(t<last+WAKE_INTERVAL&&history.length)return false;
  last=t;history.unshift(sample);history.length=Math.min(history.length,WAKE_TAPS);
  for(let i=0;i<WAKE_TAPS;i++){
   const s=history[i],k=i*4;if(!s){data[k+3]=0;continue;}
   const strength=s.speed/16*(1-i/WAKE_TAPS);
   data[k]=s.x+Math.sin(s.heading)*BOW_WATERLINE;data[k+1]=s.z+Math.cos(s.heading)*BOW_WATERLINE;
   data[k+2]=s.heading;data[k+3]=strength;
  }
  changes++;return true;
 }
 return {data,update,clear,inspect:()=>({samples:history.length,updates:changes,strength:data[3],bow:sample?[sample.x+Math.sin(sample.heading)*BOW_WATERLINE,sample.z+Math.cos(sample.heading)*BOW_WATERLINE]:null,trail:[...data]})};
}
