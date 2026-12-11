import {describeAge,DEFAULT_AGE} from './life-stage.js';
export {describeAge,DEFAULT_AGE,AGE_RANGE} from './life-stage.js';
// Character Foundry Kit: recipes are portable JSON. Lineage sets the biped's
// defaults, never human ancestry, complexion, hair, or a fixed face.
export const CHARACTER_SCHEMA='luminary.character/1';
export const PROPORTION_MODELS=Object.freeze(['classic-v1','landmark-growth-v2','age-driven-v3']);
export const AXIS_LIMITS=Object.freeze({height:[1.15,3.23],shoulders:[.72,1.35],waist:[.73,1.32],hips:[.73,1.38],mass:[.74,1.38],legs:[.74,1.29],
 faceWidth:[.77,1.26],jaw:[.74,1.28],cheek:[.78,1.24],brow:[.72,1.32],nose:[.68,1.35],chin:[.76,1.25],ears:[.76,1.31],earPoint:[0,1],trunkLength:[.84,1.18],trunkFill:[.82,1.28],limbFill:[.78,1.27]});
const frozen=rows=>Object.freeze(Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,Object.freeze(v)])));
export const LINEAGES=frozen({
 human:{label:'Human',height:1.82,legs:1,shoulders:1,hips:1,mass:1,faceWidth:1,jaw:1,earPoint:0},
 elf:{label:'Elf',height:1.98,legs:1.13,shoulders:.82,hips:.89,mass:.80,faceWidth:.90,jaw:.84,earPoint:.88},
 dwarf:{label:'Dwarf',height:1.38,legs:.81,shoulders:1.19,hips:1.10,mass:1.20,faceWidth:1.10,jaw:1.15,earPoint:.04},
 giant:{label:'Giant',height:3.00,legs:1.06,shoulders:1.18,hips:1.06,mass:1.12,faceWidth:1,jaw:1.07,earPoint:.03},
 orc:{label:'Orc',height:2.22,legs:.96,shoulders:1.22,hips:1.04,mass:1.17,faceWidth:1.09,jaw:1.24,brow:1.21,earPoint:.48,tusk:.92},
 troll:{label:'Troll',height:2.71,legs:.89,shoulders:1.23,hips:.94,mass:1.19,faceWidth:1.14,jaw:1.21,brow:1.18,nose:1.19,earPoint:.70,tusk:.59},
 halfling:{label:'Halfling',height:1.26,legs:.90,shoulders:.91,hips:1.01,mass:.97,faceWidth:1.13,jaw:.96,earPoint:.20},
 draugr:{label:'Draugr',height:1.99,legs:1.05,shoulders:.96,hips:.86,mass:.81,faceWidth:.97,jaw:1.08,brow:1.22,earPoint:.12},
});
export const BUILDS=frozen({
 straight:{label:'Straight',shoulders:1,waist:1,hips:1,mass:1},
 lean:{label:'Lean',shoulders:.91,waist:.85,hips:.93,mass:.87},
 athletic:{label:'Athletic',shoulders:1.10,waist:.88,hips:.99,mass:1.05},
 broad:{label:'Broad',shoulders:1.19,waist:1.10,hips:1.04,mass:1.12},
 soft:{label:'Soft',shoulders:.97,waist:1.22,hips:1.14,mass:1.13},
 full:{label:'Full hips',shoulders:.91,waist:.89,hips:1.22,mass:1.04},
 compact:{label:'Compact',shoulders:1.04,waist:.98,hips:1.07,mass:1.07}
});
export const SKINS=Object.freeze({porcelain:'#edc3aa',fair:'#dfa785',peach:'#d69878',beige:'#bc8761',olive:'#aa7950',copper:'#a6684a',brown:'#895038',deep:'#683f31',ebony:'#4b302a',moss:'#778467',slate:'#788789',ashen:'#9da09b',frost:'#9babb7'});
export const HAIR_STYLES=Object.freeze(['bald','crop','close-curls','waves','braid','topknot','shorn']);
export const HAIR_AXIS_LIMITS=Object.freeze({density:[.50,1.55],curl:[.45,1.70],part:[-1,1],length:[.65,1.45]});
export const HAIR_COLORS=Object.freeze({ink:'#1c1918',black:'#312421',brown:'#553329',auburn:'#763c2c',sandy:'#aa7b49',flax:'#cab485',silver:'#a7a594',white:'#c6c7b8'});
export const EYES=Object.freeze({brown:'#65412d',hazel:'#72744a',amber:'#b77836',green:'#506848',blue:'#527f97',grey:'#7b8585',dark:'#312524'});
export const OUTFITS=frozen({scout:{name:'Scout',cloth:'#385150',secondary:'#2c3c42',leather:'#49382b',trim:'#a39261'},forge:{name:'Forge',cloth:'#834738',secondary:'#393639',leather:'#4c3329',trim:'#b18b56'},warden:{name:'Warden',cloth:'#42546a',secondary:'#303642',leather:'#55463d',trim:'#adaca1'},hearth:{name:'Hearth',cloth:'#73714c',secondary:'#413b32',leather:'#593d2a',trim:'#c6a377'},base:{name:'Base layers',cloth:'#403b39',secondary:'#292c31',leather:'#574738',trim:'#8c816d'}});
const has=(a,k)=>Object.hasOwn(a,k);
const limit=(v,r)=>Math.max(r[0],Math.min(r[1],v));
const choose=(arr,n)=>arr[Math.min(arr.length-1,Math.floor(n*arr.length))];
const humanKeys=Object.keys(SKINS).slice(0,9);
function derive(seed,tag){let h=(seed^0x9e3779b9)>>>0;for(const c of tag)h=Math.imul(h^c.charCodeAt(0),16777619);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/2**32;}
export function defineCharacterProfile(id,input){
 if(!/^[a-z][a-z0-9-]{0,29}$/.test(id)||!input||typeof input.label!=='string'||!input.label.trim())throw Error('Profile requires an ID and display label.');
 const out={label:input.label.slice(0,50)};
 for(const [axis,range] of Object.entries(AXIS_LIMITS)){
  if(!(axis in input))continue;const v=input[axis];
  if(typeof v!=='number'||!Number.isFinite(v)||v!==limit(v,range))throw Error('Invalid profile value: '+axis);
  out[axis]=v;
 }
 if(input.tusk!==undefined){if(!Number.isFinite(input.tusk)||input.tusk<0||input.tusk>1)throw Error('Invalid tusk extent.');out.tusk=input.tusk;}
 return Object.freeze({id,...out});
}
export function resolveCharacterRecipe(input={},profiles=LINEAGES){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Recipe must be an object.');
 if(input.schema!==undefined&&input.schema!==CHARACTER_SCHEMA)throw Error('Unsupported character recipe schema.');
 const seed=Number(input.seed??1);
 if(input.seed===''||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Seed must be a uint32.');
 const fallbackLineage=input.lineage??input.profile??'human';if(!has(profiles,fallbackLineage))throw Error('Unknown profile: '+fallbackLineage);
 const p=profiles[fallbackLineage],r=t=>derive(seed,t);
 const proportionModel=input.proportionModel??(input.age!==undefined?'age-driven-v3':input.schema===CHARACTER_SCHEMA?'classic-v1':fallbackLineage==='human'?'landmark-growth-v2':'classic-v1');
 if(!PROPORTION_MODELS.includes(proportionModel))throw Error('Unknown proportion model.');
 const age=proportionModel==='age-driven-v3'?(input.age===undefined?DEFAULT_AGE:input.age):undefined;
 if(input.age!==undefined&&age===undefined)throw Error('An age requires the age-driven proportion model.');
 if(age!==undefined)describeAge(age);
 const val=(key,choices,def)=>{const v=input[key]??def;if(!has(choices,v))throw Error('Unknown '+key+': '+v);return v;};
 const build=val('build',BUILDS,choose(Object.keys(BUILDS),r('body-frame'))),f=BUILDS[build];
 const defaultSkins=fallbackLineage==='orc'?[...humanKeys,'moss','moss','slate']:fallbackLineage==='troll'?[...humanKeys,'slate','moss','moss']:fallbackLineage==='draugr'?['ashen','frost','slate','ebony','brown']:humanKeys;
 const skin=val('skin',SKINS,choose(defaultSkins,r('pigment'))); // All palette entries permitted for every profile.
 const hair=input.hair??choose(HAIR_STYLES,r('hair-style'));if(!HAIR_STYLES.includes(hair))throw Error('Unknown hair style.');
 const hairColor=val('hairColor',HAIR_COLORS,choose(Object.keys(HAIR_COLORS),r('hair-pigment')));
 const eyes=val('eyes',EYES,choose(Object.keys(EYES),r('eye-color')));
 const outfit=val('outfit',OUTFITS,choose(Object.keys(OUTFITS).filter(k=>k!=='base'),r('outfit')));
 let hairAxes;
 if(input.hairAxes!==undefined){
  if(!input.hairAxes||typeof input.hairAxes!=='object'||Array.isArray(input.hairAxes))throw Error('Hair controls must be an object.');
  hairAxes=Object.fromEntries(Object.entries(input.hairAxes).map(([k,v])=>{
   const range=HAIR_AXIS_LIMITS[k];
   if(!Array.isArray(range)||!Number.isFinite(v)||v<range[0]||v>range[1])throw Error('Invalid hair control: '+k);
   return [k,+v.toFixed(4)];
  }));
 }
 const axes={};
 for(const [k,range] of Object.entries(AXIS_LIMITS)){
  const v=input.axes?.[k];
  if(v!==undefined&&!Number.isFinite(v))throw Error('Invalid shape control: '+k);
  const pV=p[k]??1;
  const defaults=k==='height'?pV*(.94+.12*r(k)):k==='earPoint'?(p[k]??0)*(.92+.08*r(k)):
    pV*(f[k]??1)*(k==='nose'||k==='jaw'||k==='chin'||k==='brow'?.87+.26*r(k):.94+.12*r(k));
  const growthDefaults={trunkLength:1,trunkFill:1,limbFill:1};
  axes[k]=+limit(v??growthDefaults[k]??defaults,range).toFixed(4);
 }
 return Object.freeze({schema:CHARACTER_SCHEMA,proportionModel,...(age===undefined?{}:{age}),seed,lineage:fallbackLineage,build,skin,hair,hairColor,...(hairAxes?{hairAxes:Object.freeze(hairAxes)}:{}),eyes,outfit,axes:Object.freeze(axes)});
}
export function characterHref(recipe,basePath='./'){
 const url=new URL(basePath,globalThis.location?.href??'http://127.0.0.1:4173/');
 url.searchParams.set('expedition','0');url.searchParams.set('character',JSON.stringify(recipe));return url;
}
