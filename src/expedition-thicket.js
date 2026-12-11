import {thicketMaterial} from './thicket-mesh-kit.js';
import {thicketTravel} from './thicket-placement-kit.js';
import {mountBatchedFoliage} from './r11-foliage-kit.js';
import {loadSpruceCards} from './r14-spruce-cards.js';
const blank={trees:[],shrubs:[]};
export async function mountThicket(root,region,{pass=5,distantCards=true,captureBudget=false}={}){
 const [response,cards]=await Promise.all([fetch(import.meta.env.BASE_URL+'expedition/r8-thicket.json'),distantCards?loadSpruceCards():null]);
 if(!response.ok)throw Error('Thicket placement manifest unavailable');
 const data=(await response.json())[region.id]??blank,material=thicketMaterial();
 const layers=mountBatchedFoliage(root,[...data.trees,...data.shrubs],material,pass,{cards,captureBudget});
 // At boot furthest survivors should never wait on the first render tick.
 layers.view(0,0);
 return {trees:data.trees.length,shrubs:data.shrubs.length,travel:thicketTravel(region,data),
  view:layers.view,stats:()=>layers.stats,dispose(){layers.dispose();material.dispose();}};
}
