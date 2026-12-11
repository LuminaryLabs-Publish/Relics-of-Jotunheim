// Two mesh-baked views on stationary crossed planes. No camera-facing state.
import * as T from 'three';

export const spruceCardFullness=1.11;
export const spruceCardTriangles=4;
const cardAsset='expedition/spruce-cards/r14-spruce-cards';
let shared=null,pending=null;
export function peekSpruceCards(){return shared;}
export function loadSpruceCards({base=import.meta.env?.BASE_URL??'/'}={}){
 if(shared)return Promise.resolve(shared);
 if(typeof document==='undefined')return Promise.resolve(null);
 if(!pending)pending=(async()=>{
  const res=await fetch(base+cardAsset+'.json');
  if(!res.ok)throw Error('Spruce card manifest unavailable');
  const data=await res.json();
  const atlas=await new T.TextureLoader().loadAsync(base+cardAsset+'.png');
  shared=makeSpruceCardPack(data,atlas);
  return shared;
 })().catch(err=>{console.warn('Spruce cards unavailable; using far mesh.',err);pending=null;return null;});
 return pending;
}

export function makeSpruceCardGeometry(entry,atlasWidth,atlasHeight){
 const p=[],uv=[],idx=[];
 for(const [i,v] of entry.views.entries()){
  const w=v.halfWidth*spruceCardFullness,y0=v.minY,y1=v.maxY,ry=i===0?0:Math.PI/2;
  const [c,s]=[Math.cos(ry),Math.sin(ry)];
  p.push(-w*c,y0,-w*s, w*c,y0,w*s, w*c,y1,w*s, -w*c,y1,-w*s);
  // Bake manifest records top-origin pixel rectangles. Leave half-texels inside each tile.
  const u0=(v.x+.5)/atlasWidth,u1=(v.x+v.size-.5)/atlasWidth;
  const v0=1-(v.y+v.size-.5)/atlasHeight,v1=1-(v.y+.5)/atlasHeight;
  uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
  const j=i*4;idx.push(j,j+1,j+2,j,j+2,j+3);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 geo.computeVertexNormals();geo.computeBoundingSphere();geo.computeBoundingBox();
 geo.name='Mesh-baked crossed spruce · '+entry.id;
 geo.userData={r14SpruceCard:true,bakeId:entry.id,sourceMesh:entry.source,fullness:spruceCardFullness};
 return geo;
}
export function makeSpruceCardPack(data,atlas){
 if(!atlas||!data||!Number.isInteger(data.width)||!Number.isInteger(data.height)||!Array.isArray(data.entries))throw Error('Invalid spruce card pack');
 if(atlas.image&&(atlas.image.width!==data.width||atlas.image.height!==data.height))throw Error('Spruce atlas and manifest differ');
 atlas.colorSpace=T.SRGBColorSpace;atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearMipmapLinearFilter;
 atlas.generateMipmaps=true;atlas.anisotropy=4;atlas.needsUpdate=true;
 const material=new T.MeshBasicMaterial({map:atlas,alphaTest:.37,side:T.DoubleSide,depthWrite:true,transparent:false,fog:true});
 material.forceSinglePass=true;material.name='R14 spruce alpha-card atlas';
 const entries=new Map();
 for(const entry of data.entries){
  if(entry.views.length!==2)throw Error('Spruce bake omits a crossed view');
  entries.set(entry.id,{geometry:makeSpruceCardGeometry(entry,data.width,data.height),material,entry});
 }
 return {atlas,material,entries};
}
// Integer recipe for forest, one of the supplied representative seeds for hero.
export function spruceCardBatch(pack,recipe,family='forest'){
 return pack?.entries.get(family+'-'+recipe)??null;
}
