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

// Trim the light-grey veil instead of tinting or darkening the finished image.
// Regional distance/near-clear remain separate from geometric visibility.
const regionalReadability=[
 {density:.90,height:1.09,extension:2.9,ambient:.25},
 {density:.87,height:1.06,extension:3.0,ambient:.26},
 {density:.83,height:1.04,extension:3.3,ambient:.27},
 {density:.89,height:1.09,extension:3.0,ambient:.25},
 {density:.86,height:1.10,extension:3.2,ambient:.27},
 {density:.91,height:1.03,extension:3.0,ambient:.24}
];
export function routeReadability(region=0){
 return {...(regionalReadability[region]??regionalReadability[0])};
}

// A review-only generation lane. Default and previous optical budgets remain unchanged.
export const cinematicPass=value=>Math.max(0,Math.min(3,Math.floor(Number(value)||0)));
export function cinematicRoute(region=0,edition=0){
 const p=cinematicPass(edition),base=routeReadability(region);
 if(!p)return {...base,edition:0,bankHeight:0,bankWidth:1};
 const authored=[[1.4,2.9],[1.8,3.5],[1.3,2.8],[1.6,2.6],[2.1,3.7],[1.5,2.4]];
 const [bankHeight,bankWidth]=authored[region]??authored[0];
 return {...base,edition:p,density:base.density*(p<3?.98:.93),extension:base.extension+(p>=3?.65:.30),ambient:base.ambient*(p>=3?.89:.98),bankHeight,bankWidth};
}
