// Artist-facing profile recipes. Every control has a single named owner and units.
const regionRecipes=[
 ['Hall sunrise','#f2cd9c','#90a5ac',.020,.73,6.9],
 ['Highland blue hour','#d2dcff','#768ca4',.024,.78,7.8],
 ['Pursuit overcast','#f4e1c6','#879eaa',.024,.61,6.8],
 ['Crossings late sun','#ffd0a0','#99ad9d',.019,.72,7.1],
 ['Coast after squall','#d1eaff','#7f9eae',.021,.68,6.5],
 ['Ridge twilight','#e4bddd','#979cb0',.017,.57,8.6],
];
export const atmospherePasses=[
 ['Finite camera integration','Bound step size, keep an unlit reference preset, accumulate front-to-back.'],
 ['Height layering','Separate airborne haze from low cold mist; protect near-surface contrast.'],
 ['Warm and cool scattering','Separate sun color from ambient air and keep horizon tint consistent.'],
 ['Valley pockets','Introduce world-space drift and layered broad-scale cloud structure.'],
 ['Trail readability','Taper extinction close to the camera and cap haze contribution on the near third.'],
 ['Moving mist','Move coarse density slowly through fixed landmarks without temporal popping.'],
 ['Foliage shadows','Project a world-space canopy sheet along actual sun direction; keep its boundary feathered.'],
 ['Occluded shafts','Take additional directional shadow-map samples where the sun camera covers the scene.'],
 ['Depth-safe composite','Weight neighboring fog cells by eye depth; suppress light bleeding at solid silhouettes.'],
 ['Shipping tier caps','Limit ray length and render scale, maintain a clear fallback and independent quality controls.'],
];
export function atmosphereRecipe(index=0,pass=10,quality='balanced'){
 const p=Math.max(1,Math.min(10,Math.floor(+pass||10))),[name,key,air,density,anisotropy,height]=regionRecipes[index]??regionRecipes[0];
 const qualityCaps={low:[11,.33,900],balanced:[16,.44,1280],high:[24,.55,1600]};
 if(!Object.hasOwn(qualityCaps,quality))quality='balanced';
 const [steps,scale,maxWidth]=qualityCaps[quality];
 return Object.freeze({name,pass:p,quality,key:p>=3?key:'#eeeeee',air:p>=3?air:'#a8b7bd',
  density:p>=2?density:.012,height:p>=2?height:90,phase:p>=3?anisotropy:.35,
  pocket:p>=4?.47:0,nearClear:p>=5?2.7:.55,drift:p>=6?.16:0,canopy:p>=7?.93:0,
  realShadows:p>=8,edgeAware:p>=9,steps,scale,maxWidth,distance:p>=10?110:135});
}
export function integrateOpticalColumn(densities,interval){
 let transmit=1,scatter=0;
 for(const density of densities){const next=Math.exp(-Math.max(0,density)*Math.max(0,interval));scatter+=transmit*(1-next);transmit*=next;}
 return {transmit,scatter};
}
