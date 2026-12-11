import {longFade} from './r14-long-geography.js';
import {octaveNoise} from './kit-noise.js';
import {clamp,smooth,blend} from './r9-terrain-kit.js';
export const pathPasses=[
 {description:'Infinite north–south world-space trail',bend:0,width:1.28,shoulder:.60,grade:.80},
 {description:'Seed low-frequency trail meanders',bend:8.5},
 {description:'Feather terrain into tread and shoulder',shoulder:.92},
 {description:'Add loop trail reconnecting at regular junctions',loop:22},
 {description:'Widen trail on turns and ease squeeze on steep banks',curveWidth:.31},
 {description:'Raise safe crossings above the waterline',clearance:.48},
 {description:'Blend a smooth approach apron outside bridge deck',approach:1.95},
 {description:'Add variation to the trail verge and limit steep crossfall',grade:.91,verge:.28},
 {description:'Widen decks and smooth longitudinal terrain fixtures',deck:.22,gradeWindow:4.6},
 {description:'Blend route forks and adapt verge cover to local slope',wear:.32,junctionBlend:.72},
];
export function createPathKit(seed,profile,geography=null){
 const phase=((seed>>>0)%997)*.003;
 function center(z,route=0){
  const u=profile.bend*(.74*Math.sin(z*.028+phase)+.28*octaveNoise(seed^4097,z*.021,1.5,3));
  let loop=route>0&&profile.loop?profile.loop*Math.sin(z*Math.PI/183)**2*(.72+.28*Math.sin(z*.008+1)**2):0;
  const fade=geography?longFade(z):0;
  if(fade&&route>0&&profile.loop)loop=blend(loop,geography.loop(z),fade);
  return u+((fade&&geography.drift(z))||0)- profile.bend*.74*Math.sin(phase)-
    profile.bend*.28*octaveNoise(seed^4097,0,1.5,3)+loop;
 }
 function section(x,z,raw){
  const a0=center(z),a1=profile.loop?center(z,1):a0,d0=Math.abs(x-a0),d1=Math.abs(x-a1);
  const route=d1<d0?1:0,a=route?a1:a0,g=profile.gradeWindow??0;
  const measure=(axis,which)=>{
   const prev=center(z-1,which),next=center(z+1,which),slope=(next-prev)/2;
   const distance=Math.abs(x-axis)/Math.hypot(1,slope),curve=Math.min(1,Math.abs(next+prev-2*axis)*42);
   const rough=Math.abs(raw(axis,z+1)-raw(axis,z-1))*.5;
   const base=g?(.50*raw(axis,z)+.25*raw(center(z-g,which),z-g)+.25*raw(center(z+g,which),z+g)):raw(axis,z);
   const width=profile.width+(profile.curveWidth??0)*curve+Math.min(.18,rough*.19);
   const verge=(profile.verge??0)*(.5+.5*octaveNoise(seed^1201,axis*.17,z*.013,3));
   const shoulder=profile.shoulder+verge+.1*curve+(profile.wear??0)*clamp(rough)*.25;
   return {distance,width,shoulder,base,slope};
  };
  const m=measure(a,route),j=profile.junctionBlend??0;
  // Equal-distance branches share a blended saddle during a fork instead of snapping to either height.
  if(j>0&&profile.loop&&Math.abs(a0-a1)>1e-6&&Math.abs(d0-d1)<j&&Math.min(d0,d1)<3.2){
   const side=measure(route?a0:a1,1-route),w=.5*(1-smooth(0,j,Math.abs(d0-d1)));
   for(const key of ['distance','width','shoulder','base','slope'])m[key]=blend(m[key],side[key],w);
  }
  return {...m,route,center:a,wear:1-smooth(0,m.width+m.shoulder,m.distance)};
 }
 function condition(terrain,road,river,longFade=0){
  const ground=terrain.groundHeight,w=road.width+(profile.deck??0);
  const influence=1-smooth(w*.65,w+road.shoulder,road.distance);
  const approach=(profile.approach??.65)+longFade*1.35;
  const bridgeMix=profile.clearance===undefined?0:1-smooth(river.width*.91,(river.edgeWidth??river.width)+approach,river.distance);
  // Raise a road deck through the continuous bed, not the riverbed itself. Smooth approaches.
  const grade=blend(ground,road.base,profile.grade);
  const targetBridge=Math.max(grade,river.waterHeight+(profile.clearance??0));
  const target=blend(ground,grade,influence);
  const deckCore=1-smooth(w,w+road.shoulder,road.distance);
  const height=blend(target,targetBridge,bridgeMix*deckCore);
  return {height,bridge:bridgeMix>.58&&road.distance<w,roadMask:influence,path:road.distance<=road.width};
 }
 function branch(z){
  const primary=center(z),alternate=center(z,1),separation=Math.abs(alternate-primary);
  return {primary,alternate,separation,distinct:separation>2.75};
 }
 return {center,section,condition,branch};
}
