import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixedStepper} from '../src/runtime/fixed-step.js';
import {createPlayerActionController} from '../src/gameplay/player-action-controller.js';
import {createCombatState,playerStrike,enemyStrike} from '../src/gameplay/combat-state.js';
import {createCameraState,resolveCameraObstruction,resolveCameraDistance,desiredCameraPosition,shoulderTarget} from '../src/movement/third-person-camera.js';
import {createPlayerMotion} from '../src/movement/player-motion.js';
import {createGameEngine} from '../src/engine.js';
import {createAnatomicalPose,groundAnkleOffset,strikePose} from '../src/animation/anatomical-pose.js';
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);
test('uneven frames dispatch identical attack contact ticks; focus loss keeps combat clock',()=>{
 function replay(frames){
  const fixed=createFixedStepper(),actions=createPlayerActionController(),combat=createCombatState(),strikes=[];
  for(const dt of frames)fixed.advance(dt,(_,i,time)=>{
   const tick=Math.round(time*60);
   const out=actions.tick({attackPressed:[1,41,81,121].includes(tick)},1/60,{motion:{grounded:true},combatResult:combat.result});
   if(out.strike){
    assert.equal(out.attack.phase,'active');
    assert.ok(strikePose(out.attack).arm>=1.18);
    assert.equal(playerStrike(combat,time,1.5).hit,true);
    strikes.push(tick);
   }
  });
  return {strikes,health:combat.enemyHealth,time:fixed.snapshot().simulationTime};
 }
 assert.deepEqual(replay(Array(160).fill(1/60)),replay(Array.from({length:80},(_,i)=>i%2?.047:.019666666666666666)));
 const fixed=createFixedStepper();fixed.advance(1/40,()=>{});fixed.clearDebt();
 near(fixed.snapshot().simulationTime,1/60);near(fixed.snapshot().accumulator,0);
 fixed.reset();near(fixed.snapshot().simulationTime,0);
});
test('invalid contact does not deal damage or corrupt sim-time cooldowns',()=>{
 const state=createCombatState();
 for(const d of [NaN,Infinity,-1])assert.equal(enemyStrike(state,1,d).hit,false);
 assert.equal(playerStrike(state,NaN,1).started,false);
 assert.equal(state.playerHealth,100);assert.equal(state.enemyHealth,100);
});
test('native ground follows a downhill bridge ramp without flickering to airborne',()=>{
 const sample=(x,z)=>({groundHeight:z*.34,normal:{x:0,y:.947,z:-.322},surface:{traction:1,stability:1}});
 const p=createPlayerMotion(createGameEngine(),{sample,boundaryRadius:0});
 for(let i=0;i<100;i++){const s=p.tick({forward:true,sprint:true});assert.equal(s.grounded,true);near(s.y,sample(s.x,s.z).groundHeight);}
 assert.ok(p.getState().z < -7);
 const s=p.tick({forward:true,jumpPressed:true});assert.equal(s.grounded,false);assert.ok(s.vy>0);
});
test('native grounding still falls off a real ledge and retains a single owner',()=>{
 const sample=(x,z)=>({groundHeight:z>-.5?0:-2,normal:{x:0,y:1,z:0},surface:{traction:1,stability:1}});
 const p=createPlayerMotion(createGameEngine(),{sample,boundaryRadius:0});let fall=false;
 for(let i=0;i<110;i++){const s=p.tick({forward:true});if(s.z<=-.5&&s.y>-.2)fall||=!s.grounded;}
 assert.equal(fall,true);
 const s=p.getState();assert.equal(s.grounded,true);near(s.y,-2);assert.equal(s.sequence,110);
});
test('nearside terrain probe pulls a camera forward before clipping above the bridge lip',()=>{
 const s=createCameraState({pitch:.06}); 
 const sample=(x,z)=>x<.6&&z>2&&z<4?2.1:0;
 const short=resolveCameraObstruction(s,{sample});
 assert.ok(short<s.minDistance);
 const d=resolveCameraDistance(s,short,1/60,{allowNear:true});
 const p=desiredCameraPosition(s,s.focus,d,{allowNear:true}),t=shoulderTarget(s,s.focus);
 near(Math.hypot(p.x-t.x,p.y-t.y,p.z-t.z),d);
 assert.ok(d>=s.obstructionMinDistance);
 assert.ok(resolveCameraDistance(s,s.distance,1/60,{allowNear:true})>d);
 assert.equal(resolveCameraObstruction(s,{sample:()=>0}),s.distance);
});
test('planted feet use distinct ground samples and preserve shin reach on the bank',()=>{
 const state={grounded:true,heading:0,x:0,y:3,z:0};
 const sample=(x,z)=>3+x;
 near(groundAnkleOffset(state,sample,.145,0),.145);
 near(groundAnkleOffset(state,sample,-.145,0),-.12);
 near(groundAnkleOffset({...state,grounded:false},sample,.145,0),0);
 const p=createAnatomicalPose();let pose;
 for(let i=0;i<30;i++)pose=p.update({state,action:'idle',sample});
 assert.ok(Math.abs(pose.l_shin.rotation[0]-pose.r_shin.rotation[0])>.08);
});
