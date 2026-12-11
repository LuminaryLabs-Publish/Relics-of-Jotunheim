// R11 is a presentation kit: no writes to placement rows, path fields or physics.
// Pass zero is the R10 reference; later passes accumulate independently testable operations.
import {octaveNoise} from './kit-noise.js';

const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const finite=(x,d)=>Number.isFinite(x)?x:d;
const stage=p=>clamp(Math.trunc(finite(p,5)),0,5);
const seedFor=text=>{let h=2166136261;for(const c of text) h=Math.imul(h^c.codePointAt(0),16777619); return h>>>0;};
const hashWord=(s,c)=>{
 let h=(s^Math.imul(c,0x9e3779b1))|0;
 h=Math.imul(h^(h>>>16),0x21f0aaad);
 h=Math.imul(h^(h>>>15),0x735a2d97);
 return ((h^(h>>>15))>>>0)/4294967296;
};
const TAU=Math.PI*2;
export const R11_LANDMARK_PASSES=Object.freeze([
 {index:1,rock:'Quarried shoulders and differing aspect ratios.',totem:'Age and mass shift shaft proportions beneath intact engravings.',mountain:'Change ridge mass and crown heights within fixed skirts.',ground:'Local earth tones follow a multi-octave, world-space field.'},
 {index:2,rock:'Lean slabs over buried anchors and press down weathered crowns.',totem:'Offset upper shaft and crown, keeping feet rooted and faces legible.',mountain:'Lean upper ridges and add high-side lift without moving the foothill ring.',ground:'Wear a mottled central tread and leave shoulders rougher.'},
 {index:3,rock:'Cut inclined fractures and build asymmetric plate formations.',totem:'Vary beveled stone bands and the crown profile.',mountain:'Create alternating spurs and scree facets.',ground:'Sort riverbank sediments into gravel tongues and sand pockets.'},
 {index:4,rock:'Tune mineral hues and exposed/buried material response.',totem:'Establish distinct wet, stained and frost-material responses.',mountain:'Apply region-tuned snowline and erosion controls.',ground:'Carry seepage and frost to wet or sheltered shoulders only.'},
 {index:5,rock:'Refine discontinuous seams and weather spots without enlarging the footprint.',totem:'Blend basal deposits and exposed stone around the shifted crown.',mountain:'Break up strata and shift the temperature of ridges within the same skyline placements.',ground:'Combine fast broad and small detritus fields across dry/river edges.'},
]);
export function r11LandmarkRecipe(kind,place,region,pass=5){
 if(!['rock','totem','mountain'].includes(kind))throw new TypeError('unknown R11 landmark');
 pass=stage(pass);
 const code=typeof region==='string'?region:region?.id??'rel-i';
 const seed=seedFor(`${kind}/${code}/${place.id??place.variant??place.index??0}/${finite(place.x,0).toFixed(2)}/${finite(place.z,0).toFixed(2)}`);
 const v=(key,a,b)=>mix(a,b,hashWord(seed,key)), side=key=>v(key,-1,1);
 const cold=/coast|frost|alpine|summit|pursuit/i.test(code);
 const wet=/coast|pass|river/i.test(code);
 const scaleRanges={rock:[.83,1.16,.69,1.24],totem:[.93,1.06,.86,1.14],mountain:[.90,1.12,.83,1.28]};
 const [r0,r1,y0,y1]=scaleRanges[kind];
 return {kind,seed,pass,cold,wet,axis:v(5,0,TAU),
  spread:pass>=1?v(1,r0,r1):1,depth:pass>=1?v(2,r0,r1):1,
  stature:pass>=1?v(3,y0,y1):1,
  lean:pass>=2?v(7,kind==='rock'?.05:.045,kind==='rock'?.27:kind==='totem'?.16:.23):0,
  droop:pass>=2?side(8)*(kind==='mountain'?.12:.073):0,
  formation:pass>=3?Math.floor(v(9,2,6)):0,facet:pass>=3?v(10,.024,kind==='rock'?.14:kind==='mountain'?.095:.07):0,
  chipAxis:v(11,0,TAU),grainRate:v(12,2.5,5.5),strata:pass>=5?v(13,.018,.043):0,
  tint:pass>=4?[v(14,.80,1.16),v(15,.82,1.13),v(16,.84,1.16)]:[1,1,1],
  shade:pass>=4?v(17,.86,1.10):1,lichen:pass>=5?v(18,.04,wet?.24:.14):0,
  snow:pass>=4?v(19,cold?.52:.28,cold?.91:.65):null,
  erosion:pass>=4?v(20,.42,.90):null,layers:pass>=4?Math.floor(v(21,2,7)):null};
}
export function applyR11Landmark(geometry,recipe){
 if(!recipe.pass)return geometry;
 const pos=geometry.getAttribute('position'), colors=geometry.getAttribute('color'), kind=recipe.kind;
 geometry.computeBoundingBox();
 const lo=geometry.boundingBox.min.y,hi=geometry.boundingBox.max.y,dy=Math.max(1e-5,hi-lo);
 let radius=0;for(let i=0;i<pos.count;i++) radius=Math.max(radius,Math.hypot(pos.getX(i),pos.getZ(i)));
 const ax=Math.cos(recipe.axis),az=Math.sin(recipe.axis),cax=Math.cos(recipe.chipAxis),caz=Math.sin(recipe.chipAxis);
 const maxRadius=Math.min(radius,kind==='mountain'?1.15:1);
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),t=clamp((y-lo)/dy);
  const u=x*ax+z*az,v=-x*az+z*ax,a=Math.atan2(v,u);
  const exposed=smooth(0,.19,t),crown=smooth(.43,1,t),rim=1-smooth(maxRadius*.34,maxRadius,Math.hypot(x,z));
  const k=kind==='mountain'?rim*exposed:exposed;
  const grain=recipe.pass>=3?octaveNoise(recipe.seed^0x499,u*recipe.grainRate+t*1.9,v*recipe.grainRate+4.1,3):0;
  const angleFlutes=recipe.formation?Math.sin(a*recipe.formation+recipe.chipAxis+grain*.45):0;
  const cut=u*cax+v*caz+((kind==='totem')?.12:.31)*(t-.52);
  const slippage=recipe.facet*(1-smooth(.025,.22,Math.abs(cut-.2)))*exposed;
  const mineral=recipe.strata?Math.sin((t+u*.24+v*.15)*32+grain)*recipe.strata:0;
  const upper=kind==='rock'?crown*.7+t*.3:kind==='totem'?crown:t;
  // Leave the directional silhouette to the broad rock/ridge field;
  // grazing fragments become color/surface detail, not jagged profiles.
  const detail=kind==='totem'?.32:kind==='mountain'?.36:.49;
  const deform=1+k*(recipe.facet*angleFlutes*(.45+detail*grain)-slippage+mineral*detail);
  let nx=(u*mix(1,recipe.spread,k)*deform+recipe.lean*upper*k)*ax-(v*mix(1,recipe.depth,k)*deform)*az;
  let nz=(u*mix(1,recipe.spread,k)*deform+recipe.lean*upper*k)*az+(v*mix(1,recipe.depth,k)*deform)*ax;
  const f=Math.min(1,maxRadius/Math.max(1e-7,Math.hypot(nx,nz))); nx*=f;nz*=f;
  // Bottom vertices never move; damp the high terrain shell into the existing mountain skirt.
  const my=kind==='mountain'?rim:1;
  const ny=lo+(y-lo)*(1+(recipe.stature-1)*(.40+.60*t)*my)+dy*exposed*crown*my*(recipe.droop*cut+recipe.facet*angleFlutes*.21+mineral*.10);
  pos.setXYZ(i,nx,Math.max(lo,ny),nz);
  if(colors&&recipe.pass>=4){
   const mineralMix=.84+.15*t+.15*grain;
   const stain=recipe.lichen*smooth(-.14,.44,grain)*(1-smooth(.32,.88,t));
   const frost=recipe.cold?recipe.lichen*.46*smooth(.64,.98,t)*smooth(.02,.49,grain):0;
   const damping=recipe.wet?(1-.12*(1-exposed)):1;
   const rgb=[colors.getX(i),colors.getY(i),colors.getZ(i)];
   const local=[.19+frost,.23+frost,.16+frost];
   for(let q=0;q<3;q++)rgb[q]=clamp(mix(rgb[q]*recipe.tint[q]*mineralMix*recipe.shade*damping,local[q],stain)+frost*.21,0,1);
   colors.setXYZ(i,...rgb);
  }
 }
 pos.needsUpdate=true;if(colors)colors.needsUpdate=true;
 geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 geometry.userData.r11={seed:recipe.seed,pass:recipe.pass,kind,stature:recipe.stature,lean:recipe.lean,formation:recipe.formation,radiusLimit:maxRadius};
 return geometry;
}

export function r11GroundAppearance({x=0,z=0,seed=58483,bladeHeight=0,biome=.5,
 riverDistance=Infinity,riverWidth=0,pathDistance=Infinity,pathWidth=0}={},pass=5){
 const p=stage(pass),N=(s,k)=>octaveNoise((finite(seed,58483)^s)>>>0,finite(x,0)*k,finite(z,0)*k,4);
 const trail=pathWidth>0&&Number.isFinite(pathDistance)?1-smooth(.78,1.26,pathDistance/pathWidth):0;
 const band=riverWidth>0&&Number.isFinite(riverDistance)?1-smooth(.13,2.45,Math.abs(riverDistance-riverWidth)):0;
 const broad=p>=1?N(11,.081):0, tread=p>=2?N(73,.36):0, sorting=p>=3?N(19,.23):0;
 const detritus=p>=5?N(118,.79):0, moist=p>=4?N(89,.15):0;
 const wetness=p>=4?clamp(band*(.43+.46*moist)*(1-.4*trail)):0;
 const frost=p>=4?clamp(smooth(.34,.84,finite(biome,.5)+.018*finite(bladeHeight,0)+.26*broad)*(.17+.44*band)*(1-.63*trail)):0;
 return {trailWear:p>=2?clamp(trail*(.47+.42*tread+.21*broad+.13*detritus)):0,
  bankSorting:p>=3?clamp(band*(.49+.49*sorting+.17*detritus)):0,
  frost,wetness,
  gully:p>=5?clamp(band*smooth(.22,.63,Math.abs(sorting)+.19*detritus)):0,
  tintScale:clamp(1+.15*broad+.10*detritus-.055*wetness,.85,1.15)};
}
