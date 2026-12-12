import {summitTrail,trailMesh,trailStartZ} from './summit-trail-kit.mjs';
import {summitMesh,summitLODResolutions} from './summit-kit.mjs';
import {caveSpec,caveSection,caveFloor,caveMesh} from './cave-kit.mjs';
// Review-scale geometry; no runtime quest or collision changes.
export const worldSpec=Object.freeze({width:2000,length:4000,chunk:500,cliffHeight:1500,summitHeight:600,version:4});
export function worldFields(seed){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff) throw new RangeError('Use an unsigned 32-bit world seed.');
 const salt=(n)=>{let a=(seed^n)>>>0;a=Math.imul(a^(a>>>16),0x7feb352d);a=Math.imul(a^(a>>>15),0x846ca68b);return ((a^(a>>>16))>>>0)/4294967296};
 const phase=salt(11)*Math.PI*2,phase2=salt(17)*Math.PI*2;
 const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const summit=Object.freeze([1125,-3625]);
 const coast=(n)=>1680+46*Math.sin(n/140+phase)+39*Math.sin(n/340+phase2);
 function rawHeight(x,z){
  const n=-z;
  const w=Math.max(0,Math.min(1,(330-x)/165)), lean=35*Math.sin(w*4+n/280);
  const zz=n+lean;
  const rib=Math.pow(.5+.5*Math.sin(zz/57+phase+1.1*Math.sin(zz/247)),3);
  const spurs=Math.pow(.5+.5*Math.sin(n/137+phase2),2);
  const cleft=Math.exp(-((Math.sin(zz/88+phase2+.63*Math.sin(zz/156))/.27)**2));
  const edge=204+89*spurs+112*rib-71*cleft+13*Math.sin(zz/19+phase);
  const t=smooth((edge+81-x)/144);
  const shoulder=t*(1-t)*(38*Math.sin(zz/39+t*3)+33*Math.sin(zz/98+t*6))/1500;
  const ramp=Math.max(0,Math.min(1,t+shoulder));
  const f=Math.exp(-(((x-summit[0])/330)**2+((n+summit[1])/420)**2));
  const peak=(cx,cz,wx,wz)=>Math.max(0,1-Math.sqrt(((x-cx)/wx)**2+((n-cz)/wz)**2))**1.22;
  const satellite=(1-f)*(410*peak(726,3460,280,350)+405*peak(1440,3760,240,255)+365*peak(955,3930,220,290));
  const rag=(Math.sin(n/51+x/67+phase)+.43*Math.sin(n/24-x/39+phase2))*34;
  const lower=35+(1-f)*(12*Math.sin(x/99+phase)*Math.cos(n/130+phase2)+9*Math.cos(n/39+x/73+phase));
  const bench=(1-f)*Math.exp(-(((x-edge-109)/116)**2))*(63+36*spurs);
  const crestWeight=smooth(x/82)*(1-smooth((x-153)/113));
  const ridgeTeeth=(.66*Math.abs(Math.sin(n/84+phase)+.37*Math.sin(n/39+phase2))+.29*Math.abs(Math.sin(n/23+phase))+.11*Math.sin(n/13));
  const crown=1500+crestWeight*(250*ridgeTeeth-145);
  const land=(lower+565*f+satellite+f*(1-f)*rag*4+bench)*(1-ramp)+crown*ramp;
  return (land*smooth((coast(n)-x)/115)-Math.max(0,x-coast(n))*.13);
 }
 const trail=summitTrail(seed,summit,rawHeight);
 const caveBase=rawHeight(caveSpec.approach,caveSpec.z);
 function height(x,z){
  let h=rawHeight(x,z);
  if(x>345&&x<690){
   const sec=caveSection(x),v=Math.abs(z-sec.z),mask=(1-smooth((v-33)/51))*smooth((x-345)/37)*(1-smooth((x-610)/65));
   const floor=caveFloor(x,caveBase),target=x<=caveSpec.mouth?floor-1.6:floor;
   h=h*(1-mask)+target*mask;
  }
  if(z<trailStartZ+60&&z>summit[1]-70&&x>550&&x<1500){
   const near=trail.nearest(x,z),mask=1-smooth((near.offset-21)/50);
   const target=near.distance>trail.length-7?near.height:near.height-.36;
   h+=(target-h)*mask;
  }
  return Math.round(h*1000)/1000;
 }
 return {seed,version:worldSpec.version,summit,coast,height,caveBase,trail};
}
export function terrainChunk(fields,cx,cz,segments=10){
 if(![cx,cz,segments].every(Number.isInteger)||cx<0||cx>=4||cz<0||cz>=8||segments<1||segments>40)throw new RangeError('Invalid chunk or sampling resolution.');
 const vertices=[],faces=[],stride=segments+1,step=worldSpec.chunk/segments;
 const id=i=>'v'+i;
 for(let j=0;j<=segments;j++)for(let i=0;i<=segments;i++){
  const x=(cx*segments+i)*step,z=-(cz*segments+j)*step;
  vertices.push({id:id(vertices.length),position:[x,fields.height(x,z),z]});
 }
 for(let j=0;j<segments;j++)for(let i=0;i<segments;i++){
  const a=j*stride+i,b=a+1,c=a+stride,d=c+1;
  for(const v of [[a,b,c],[b,d,c]])faces.push({id:'f'+faces.length,vertices:v.map(id)});
 }
 return {vertices,faces,attributes:[]};
}
export function composeTerrain(engine,seed,segments=10,{withCave=false,withSummit=false,withTrail=false}={}){
 const {authoringProject:p,authoringPublishing:pub}=engine.n, fields=worldFields(seed);
 const operations=[],nodes=[];
 for(let cz=0;cz<8;cz++)for(let cx=0;cx<4;cx++){
  if(withSummit && cz>=6 && cx>=1 && cx<=2)continue;
  const id='terrain-'+cx+'-'+cz;
  operations.push({id:'mesh.create',args:{id,mesh:terrainChunk(fields,cx,cz,segments)}});
  nodes.push({id:'node-'+id,meshId:id,name:id});
 }
 if(withSummit){
  for(let level=0;level<summitLODResolutions.length;level++){
   const id='final-mountain-lod-'+level;
   operations.push({id:'mesh.create',args:{id,mesh:summitMesh(fields,level,segments)}});
   nodes.push({id:'node-'+id,meshId:id,name:'Final mountain · LOD '+level});
  }
 }
 if(withTrail){
  operations.push({id:'mesh.create',args:{id:'summit-trail',mesh:trailMesh(fields.trail)}});
  nodes.push({id:'node-summit-trail',meshId:'summit-trail',name:'Seeded route to northern summit'});
 }
 if(withCave){
  operations.push({id:'mesh.create',args:{id:'walkup-cave',mesh:caveMesh(fields.caveBase)}});
  nodes.push({id:'node-walkup-cave',meshId:'walkup-cave',name:'Walk-up cave and chamber'});
 }
 const receipt=p.execute({requestId:'relics-terrain-v4-'+seed,epoch:p.context().epoch,operations:[...operations,{id:'assembly.set',args:{id:'world-blockout',content:{nodes}}}]});
 return {receipt,packet:pub.prepare({assemblyId:'world-blockout'}),fields};
}
