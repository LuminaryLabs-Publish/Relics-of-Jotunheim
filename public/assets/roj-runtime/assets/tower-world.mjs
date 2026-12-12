import {towerPlan,buildTower,constrainTowers} from './tower-kit.mjs';
export function mountTowers({root,region,heightAt,lots,seed,THREE}){
 const {Geometry,Attribute,Material,Mesh}=THREE;
 const plan=towerPlan(region,heightAt,lots,seed);
 const mat=new Material({vertexColors:true,roughness:.96,metalness:0});
 mat.onBeforeCompile=(s)=>{
  s.vertexShader='varying vec3 towerWorldSurface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntowerWorldSurface=position;');
  s.fragmentShader=`
    varying vec3 towerWorldSurface;
    float oldGrowthHash(vec3 p){return fract(sin(dot(p,vec3(27.13,67.19,31.73)))*43758.5453);}
    float oldGrowthNoise(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      float a=mix(oldGrowthHash(i),oldGrowthHash(i+vec3(1.,0.,0.)),f.x);
      float b=mix(oldGrowthHash(i+vec3(0.,0.,1.)),oldGrowthHash(i+vec3(1.,0.,1.)),f.x);
      float c=mix(oldGrowthHash(i+vec3(0.,1.,0.)),oldGrowthHash(i+vec3(1.,1.,0.)),f.x);
      float d=mix(oldGrowthHash(i+vec3(0.,1.,1.)),oldGrowthHash(i+vec3(1.,1.,1.)),f.x);
      return mix(mix(a,b,f.z),mix(c,d,f.z),f.y);
    }
  `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float barkMask=step(.021,vColor.r-vColor.g);
    vec3 barkP=towerWorldSurface*vec3(1.22,.12,1.22);
    float ripple=oldGrowthNoise(barkP+vec3(sin(barkP.y*.7)*.24,0.0,cos(barkP.y*.8)*.27));
    float fine=oldGrowthNoise(barkP*vec3(3.6,.68,3.6));
    float rough=oldGrowthNoise(barkP*vec3(.33,1.5,.33));
    float ribs=smoothstep(.23,.69,ripple*.66+fine*.23+rough*.11);
    diffuseColor.rgb*=mix(1.0,.54+.81*ribs,barkMask);
    diffuseColor.rgb+=vec3(.022,.013,.005)*ribs*barkMask;
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 xp=dFdx(-vViewPosition),yp=dFdy(-vViewPosition);
    vec3 a=cross(yp,normal),b=cross(normal,xp);
    float denom=dot(xp,a); 
    float bump=ribs*barkMask*.18;
    normal=normalize(normal*max(abs(denom),1e-6)-sign(denom)*(dFdx(bump)*a+dFdy(bump)*b));
  `);
  s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        float giantFog=1.0-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*.24);
      #else
        float giantFog=smoothstep(fogNear*1.38,fogFar*2.80,vFogDepth);
      #endif
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,giantFog);
    #endif`);
 };
 mat.customProgramCacheKey=()=> 'roj-giant-bark-fog-v2';
 const sectors=new Map(),cell=28;
 for(const t of plan.trees){
  const x=Math.floor(t.x/cell),z=Math.floor(t.z/cell),id=x+':'+z;
  if(!sectors.has(id))sectors.set(id,{trees:[],x:(x+.5)*cell,z:(z+.5)*cell,meshes:new Map()});
  sectors.get(id).trees.push(t);
 }
 let ticks=0,triangles=0,vines=0,boughs=0,minVineTip=Infinity;
 function mesh(s,tier){
  if(s.meshes.has(tier))return s.meshes.get(tier);
  const vertices=[],colors=[],indices=[];
  let vineCount=0,boughCount=0,lowest=Infinity;
  for(const t of s.trees){
   const part=buildTower(t,tier),offset=vertices.length/3;
   vineCount+=part.vegetation.vines;boughCount+=part.vegetation.boughs;lowest=Math.min(lowest,part.vegetation.minTip);
   for(let k=0;k<part.position.length;k+=3)vertices.push(part.position[k]+t.x,part.position[k+1]+t.y,part.position[k+2]+t.z);
   for(const c of part.color)colors.push(c);
   for(const q of part.index)indices.push(q+offset);
  }
  const g=new Geometry().setAttribute('position',new Attribute(vertices,3)).setAttribute('color',new Attribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new Mesh(g,mat);m.name='Old-growth crown and trunk LOD '+tier;m.receiveShadow=true;
  m.userData.towerTriangles=indices.length/3;m.userData.canopy={vineCount,boughCount,lowest};root.add(m);s.meshes.set(tier,m);return m;
 }
 function view(x,z,force=false){
  if(!force&&ticks++%8)return;
  triangles=vines=boughs=0;minVineTip=Infinity;
  for(const s of sectors.values()){
   const d=Math.hypot(x-s.x,z-s.z),next=d<(s.active===1?49:41)?1:0;
   const current=mesh(s,next);for(const m of s.meshes.values())m.visible=m===current;
   s.active=next;triangles+=current.userData.towerTriangles;
   const c=current.userData.canopy;vines+=c.vineCount;boughs+=c.boughCount;minVineTip=Math.min(minVineTip,c.lowest);
  }
 }
 view(0,0,true);
 return {
  view,
  constrain:(p,v,s)=>constrainTowers(plan.trees,p,v,s),
  probe:()=>({region:plan.region,reference:plan.reference,trees:plan.trees,activeTriangles:triangles,batches:sectors.size,canopy:{vines,boughs,minVineTip}})
 };
}
