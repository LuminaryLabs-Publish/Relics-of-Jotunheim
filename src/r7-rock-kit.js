// R7 procedural boulder. The seed describes structural geometry, not a material swap.
import * as T from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { octaveNoise } from './kit-noise.js';

export const R7_ROCK_COUNT=100;
export const R7_ROCK_FOOTPRINT=Object.freeze({radius:1,minY:-.66,maxY:.96});
const editions=['weathered','cleaved','glacial','bedded','angular'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

export function r7RockRecipe(index){
 if(!Number.isInteger(index)||index<0||index>=R7_ROCK_COUNT)throw new RangeError('rock index must be an integer from 0 to 99');
 const seed=(0xd213a3e9+Math.imul(index,0x9e3779b9))>>>0;
 const roll=(c)=>.5+.5*octaveNoise(seed^c,12.33+c*.91,-3.56+c*.37,2);
 const archetype=index%editions.length;
 const azimuth=roll(4)*Math.PI*2;
 return {
  index,seed,family:editions[archetype],archetype,azimuth,
  width:[1.11,1.02,.93,1.05,.96][archetype]+(roll(1)-.5)*.22,
  depth:[.85,.69,.95,.64,.78][archetype]+(roll(2)-.5)*.29,
  tilt:(roll(3)-.5)*.68,
  jointDepth:[.23,.55,.29,.45,.52][archetype]+roll(5)*.17,
  bedding:[.08,.12,.055,.155,.10][archetype]+roll(6)*.06,
  amplitude:[.19,.18,.12,.18,.245][archetype],
  layers:3+Math.floor(roll(7)*3)
 };
}

function projectCut(p,n,d,force){
 const overshoot=n[0]*p[0]+n[1]*p[1]+n[2]*p[2]-d;
 if(overshoot>0){
  const relief=overshoot*force;
  p[0]-=n[0]*relief;p[1]-=n[1]*relief;p[2]-=n[2]*relief;
 }
}

export function makeR7Rock(index,lod=0){
 const spec=r7RockRecipe(index);
 if(lod!==0&&lod!==1)throw new RangeError('rock LOD must be 0 or 1');
 // Start with an indexed closed manifold (the stock primitive uses duplicated seams).
 const source=new T.IcosahedronGeometry(1,lod===0?4:1);
 source.deleteAttribute('normal');source.deleteAttribute('uv');
 const geo=mergeVertices(source,1e-6);source.dispose();
 const position=geo.getAttribute('position'),colors=new Float32Array(position.count*3);
 const co=Math.cos(spec.azimuth),si=Math.sin(spec.azimuth);
 const beddingNormal=[.25*co,.92,.25*si];
 const noise=(key,a,b,n=spec.layers)=>octaveNoise(spec.seed^key,a,b,n);
 const cuts=[
  [[co*.82,.44,si*.82],.53+.18*noise(91,2,8),spec.jointDepth],
  [[-si*.83,-.31,co*.83],.55+.20*noise(92,3,7),spec.jointDepth],
  [[-co*.75,.53,-si*.75],.55+.17*noise(93,4,6),spec.jointDepth*.83]
 ];
 cuts.forEach(c=>{const l=Math.hypot(...c[0]);c[0]=c[0].map(x=>x/l);});
 let minY=Infinity,maxY=-Infinity,maxR=0;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
  // Octave fields live in face coordinates, not UV charts. Bedding is oriented in object space.
  const u=x*co-z*si,w=x*si+z*co;
  const bulk=(noise(17,u*1.65+y*.63,w*1.74)+noise(83,y*2.25+w*.63,u*2.21+6))*.5;
  const shear=noise(119,u*2.7+w*.56,y*3.8+2,4);
  const bedding=y*beddingNormal[1]+x*beddingNormal[0]+z*beddingNormal[2];
  const phase=bedding*(2.1+(index%7)*.26)*Math.PI+bulk*.68;
  const step=Math.tanh(Math.sin(phase)*2.6);
  const weather=(1+spec.amplitude*bulk+.06*shear);
  const geometryBedding=spec.bedding*step*(.56+.44*(1-y*y));
  const p=[(u*spec.width+y*spec.tilt*.45)*weather+geometryBedding*u,
     y*weather+.06*u*shear+.12*geometryBedding,
     (w*spec.depth-y*spec.tilt*.23)*weather+geometryBedding*w];
  for(const [n,d,f] of cuts)projectCut(p,n,d,f);
  // Flatten only the bottom, retaining a closed contact disk for placement.
  // Convex shoulder goes into a broader, flatter buried contact zone.
  // Do not increase radial footprint or move the authored pivot.
  const foot=-.65+.035*geoSeedPhase(spec.seed);
  const support=clamp((-p[1]-.44)/.22,0,1);
  const s=support*support*(3-2*support);
  p[1]=Math.max(foot,p[1]-.036*s);
  const px=p[0]*co+p[2]*si,pz=-p[0]*si+p[2]*co;
  position.setXYZ(i,px,p[1],pz);
  minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);maxR=Math.max(maxR,Math.hypot(px,pz));
  const c=clamp(.83+.11*bulk+.09*shear+step*.055,.66,1);
  colors[3*i]=c*(1+.02*shear);colors[3*i+1]=c*(1-.014*shear);colors[3*i+2]=c*(1+.028*bulk);
 }
 const radius=.92+.08*(.5+.5*noise(213,19.6,-11.4,3));
 for(let i=0;i<position.count;i++)position.setXYZ(i,position.getX(i)*radius/maxR,
  -.66+(position.getY(i)-minY)*1.62/(maxY-minY),position.getZ(i)*radius/maxR);
 geo.setAttribute('color',new T.BufferAttribute(colors,3));position.needsUpdate=true;
 geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
 geo.name='R7 rock '+index+' '+spec.family+' LOD'+lod;
 geo.userData={...spec,lod,footprint:R7_ROCK_FOOTPRINT};
 return geo;
}

function geoSeedPhase(seed){return (seed&255)/255;}
