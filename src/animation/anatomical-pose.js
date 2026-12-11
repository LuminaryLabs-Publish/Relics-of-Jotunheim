// Pose-only articulation. NexusEngine remains the sole movement/ground-contact owner.
import {ANATOMY,anatomicalRig} from './anatomical-surface.js';
const PI=Math.PI,TAU=2*PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function solveLeg(hipY,ankleY,ankleZ,upper=ANATOMY.upperLeg,lower=ANATOMY.lowerLeg){
 const dy=ankleY-hipY,dz=ankleZ;
 const d=clamp(Math.hypot(dy,dz),Math.abs(upper-lower)+.001,upper+lower-.001);
 const aim=Math.atan2(-dz,-dy);
 const hip=aim+Math.acos(clamp((upper*upper+d*d-lower*lower)/(2*upper*d),-1,1));
 const knee=-(PI-Math.acos(clamp((upper*upper+lower*lower-d*d)/(2*upper*lower),-1,1)));
 return {hip,knee,ankle:-hip-knee,reach:d};
}
export function gaitTargets(phase,speed,action,fit=ANATOMY,motion){
 const athletic=action==='run'||action==='sprint',stride=(athletic?.33:.23)*(motion?.cycle??1);
 const stance=speed<.16||!['walk','run','sprint','strafe_left','strafe_right','backward_walk','crouch_walk'].includes(action);
 return [-1,1].map((side,i)=>{
  const p=phase+(i?PI:0),lift=Math.max(0,Math.sin(p));
  return {z:stance?0:Math.cos(p)*stride,y:fit.ankleY+(stance?0:lift*(athletic?.17:.10)*(motion?.lift??1))};
 });
}
const blend=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function strikePose(attack){
 if(!attack)return {arm:1.18,elbow:.26,twist:.18};
 const t=clamp(attack.progress,0,1);
 if(attack.phase==='windup'){
  // Draw back quickly, then travel forward before the contact tick starts.
  const arm=t<.35?blend(.08,-.42,ease(t/.35)):blend(-.42,1.18,ease((t-.35)/.65));
  return {arm,elbow:blend(.76,.21,ease(t)),twist:blend(-.24,.18,ease(t))};
 }
 if(attack.phase==='active')return {arm:blend(1.18,1.34,ease(t)),elbow:.21,twist:blend(.18,.28,ease(t))};
 return {arm:blend(1.34,0,ease(t)),elbow:blend(.21,.1,ease(t)),twist:blend(.28,0,ease(t))};
}
export function groundAnkleOffset(state,sample,hipX,ankleZ){
 if(!state.grounded||typeof sample!=='function'||![state.x,state.y,state.z].every(Number.isFinite))return 0;
 const h=state.heading||0,c=Math.cos(h),s=Math.sin(h),raw=sample(state.x+hipX*c+ankleZ*s,state.z-hipX*s+ankleZ*c);
 const floor=typeof raw==='number'?raw:raw?.groundHeight;
 return Number.isFinite(floor)?clamp(floor-state.y,-.12,.20):0;
}
export function createAnatomicalPose({solveIK,rig=anatomicalRig(),fit=ANATOMY,motion}={}){
 const hips=['l_thigh','r_thigh'].map(name=>rig.find(b=>b.name===name).position);let phase=0,phaseSpeed=0,elapsed=0;const ankleOffset=[0,0],plants=[null,null];
 const pose=Object.fromEntries(rig.map(b=>[b.name,{position:[...b.position],rotation:[0,0,0]}]));
 function reset(){phase=0;phaseSpeed=0;elapsed=0;ankleOffset.fill(0);plants.fill(null);for(const b of rig){pose[b.name].position=[...b.position];pose[b.name].rotation=[0,0,0];}}
 function update({dt=1/60,state={},action='idle',moving=true,sample,attack}={}){
  dt=Number.isFinite(dt)?clamp(dt,0,.1):0;
  elapsed+=dt;
  const velocity=Math.hypot(state?.vx||0,state?.vz||0);
  const locomoting=moving&&velocity>.16&&['walk','run','sprint','strafe_left','strafe_right','backward_walk','crouch_walk'].includes(action);
  const athletic=action==='run'||action==='sprint';
  const targetRate=locomoting?clamp(velocity/(athletic?3.8:2.4),.45,2.6)*TAU/(motion?.cycle??1):0;
  const alpha=1-Math.exp(-13*dt);
  phaseSpeed+=(targetRate-phaseSpeed)*(1-Math.exp(-11*dt));phase=(phase+phaseSpeed*dt)%TAU;
  const targets=gaitTargets(phase,velocity,locomoting?action:'idle',fit,motion);
  const swingPose=action==='light_attack'?strikePose(attack):null;
  const swingAlpha=1-Math.exp(-34*dt);
  const crouch=action.startsWith('crouch')?.18:0;
  // Reserve a little leg extension for descents so the foot can meet the bank
  // rather than fully stretching at the actor's root-height plane.
  const downReserve=state.grounded&&typeof sample==='function'?(locomoting?.080:.055):0;
  const pelvis=pose.pelvis;
  pelvis.position[1]+=(fit.pelvisY-crouch-downReserve-pelvis.position[1])*alpha;
  for(const [i,side] of ['l','r'].entries()){
   const stance=targets[i],hipY=pelvis.position[1]+hips[i][1];
   const p=phase+i*PI,lift=Math.max(0,Math.sin(p)),hipX=hips[i][0];
   if(state.grounded&&locomoting&&lift<=.015&&[state.x,state.z].every(Number.isFinite)){
    const h=state.heading||0,c=Math.cos(h),s=Math.sin(h);
    // Retain the ground-space foot anchor through the flat middle of stance;
    // fade back to the procedural stride near touchdown/toe-off, and release
    // anchors on pivots which the sagittal two-bone solver cannot reach.
    const anchor=plants[i]??={x:state.x+hipX*c+stance.z*s,z:state.z-hipX*s+stance.z*c};
    const ax=anchor.x-state.x,az=anchor.z-state.z;
    const localZ=ax*s+az*c,sideSlip=Math.abs(ax*c-az*s-hipX);
    const weight=ease(-Math.sin(p)*2)*(.92-ease(sideSlip/.20)*.92);
    stance.z=blend(stance.z,clamp(localZ,-.39,.39),weight);
   }else plants[i]=null;
   const footFloor=groundAnkleOffset(state,sample,hipX,stance.z);
   // Track ground more tightly during stance, and blend terrain offset out
   // during the high part of swing instead of snapping the planted knee.
   ankleOffset[i]+=(footFloor*(1-.55*lift)-ankleOffset[i])*(1-Math.exp(-22*dt));
   stance.y+=ankleOffset[i];
   let leg=solveLeg(hipY,stance.y,stance.z,fit.upperLeg,fit.lowerLeg);
   if(typeof solveIK==='function'){
    const root={x:0,y:hipY,z:0},target={x:0,y:stance.y,z:stance.z};
    const result=solveIK({root,target,upperLength:fit.upperLeg,lowerLength:fit.lowerLeg,poleDirection:{x:0,y:0,z:-1}});
    if(result?.mid&&result?.end&&[result.mid.y,result.mid.z,result.end.y,result.end.z].every(Number.isFinite)){
     const hip=Math.atan2(-result.mid.z,root.y-result.mid.y);
     const shinWorld=Math.atan2(-(result.end.z-result.mid.z),result.mid.y-result.end.y);
     leg={hip,knee:shinWorld-hip,ankle:-shinWorld};
    }
   }
   const thigh=pose[side+'_thigh'],shin=pose[side+'_shin'],foot=pose[side+'_foot'];
   thigh.rotation[0]+=(leg.hip-thigh.rotation[0])*alpha;
   shin.rotation[0]+=(leg.knee-shin.rotation[0])*alpha;
   foot.rotation[0]+=(leg.ankle-foot.rotation[0])*alpha;
   // Toe-off is presentation-only. Keep a planted foot flat, then roll the
   // trailing forefoot as it lifts; simulation contact stays in NexusEngine.
   const trail=Math.max(0,Math.cos(p));
   const toeOff=locomoting?trail*Math.min(1,lift*2)*(athletic?.21:.15):0;
   pose[side+'_toe'].rotation[0]+=(toeOff-pose[side+'_toe'].rotation[0])*alpha;
   const swing=locomoting?Math.sin(phase+i*PI):0;
   const upper=pose[side+'_upper_arm'],fore=pose[side+'_forearm'];
   const guarded=action==='block';
   const arm=guarded?.55:(i===1&&swingPose)?swingPose.arm:-swing*(athletic?.54:.32)*(motion?.swing??1);
   const elbow=guarded?1.75:(i===1&&swingPose)?swingPose.elbow:.10+Math.max(0,swing)*.20;
   const armAlpha=(guarded||swingPose)?swingAlpha:alpha;
   const armSplay=guarded?(side==='l'?-1:1)*.25:0;
   upper.rotation[0]+=(arm-upper.rotation[0])*armAlpha;
   fore.rotation[0]+=(elbow-fore.rotation[0])*armAlpha;
   upper.rotation[2]+=(armSplay-upper.rotation[2])*armAlpha;
  }
  pelvis.rotation[2]+=((locomoting?Math.sin(phase)*.025:0)-pelvis.rotation[2])*alpha;
  pose.chest.rotation[1]+=((swingPose?swingPose.twist:locomoting?Math.sin(phase)*.04*(motion?.twist??1):0)-pose.chest.rotation[1])*(swingPose?swingAlpha:alpha);
  pose.chest.rotation[0]+=((motion?motion.lean+motion.breath*Math.sin(elapsed*TAU/2.6):0)-pose.chest.rotation[0])*alpha;
  if(action==='jump'||action==='fall'){
   for(const side of ['l','r']){
    pose[side+'_thigh'].rotation[0]+=(.33-pose[side+'_thigh'].rotation[0])*alpha;
    pose[side+'_shin'].rotation[0]+=(-.55-pose[side+'_shin'].rotation[0])*alpha;
   }
  }else if(action==='dodge'){
   pose.chest.rotation[0]+=(.35-pose.chest.rotation[0])*alpha;
   pelvis.rotation[2]+=(.14-pelvis.rotation[2])*alpha;
  }else if(action==='land'||action==='heavy_landing'){
   pelvis.position[1]+=(fit.pelvisY-(action==='heavy_landing'?.15:.06)-pelvis.position[1])*alpha;
  }
  return pose;
 }
 reset();return {update,reset,getPose:()=>pose};
}
