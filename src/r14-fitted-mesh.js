import * as T from 'three';
// Silhouettes describe the fitted part, with independent shoulder, waist,
// hem, cap, seam and depth profiles. Rendered geometry is not a primitive.
const profiles=Object.freeze({
 volume:{rings:[[-1,.012],[-.96,.29],[-.79,.56],[-.53,.82],[-.17,.98],[.16,1],[.49,.90],[.75,.66],[.94,.37],[1,.012]],power:.98,n:16,shape:.025},
 cranium:{rings:[[-1,.012],[-.82,.52],[-.57,.79],[-.28,.91],[.18,1],[.56,.93],[.82,.67],[1,.015]],power:.91,n:18,shape:.038},
 joint:{rings:[[-1,.012],[-.84,.50],[-.53,.79],[-.15,.98],[.23,1],[.64,.72],[.91,.37],[1,.012]],power:.91,n:14,shape:.029},
 paw:{rings:[[-1,.025],[-.83,.72],[-.54,.93],[-.13,1],[.30,.92],[.64,.77],[.86,.50],[1,.025]],power:.77,n:16,shape:.043},
 limb:{rings:[[-.5,.56],[-.46,.69],[-.27,.82],[-.03,.91],[.19,1.00],[.39,.92],[.5,.74]],power:.96,n:14,shape:.041},
 sleeve:{rings:[[-.5,.63],[-.44,.73],[-.24,.88],[-.04,.97],[.19,1.02],[.39,.92],[.5,.76]],power:.94,n:16,shape:.045},
 shell:{rings:[[-.5,.64],[-.45,.80],[-.28,.91],[-.04,.94],[.21,1.00],[.38,.86],[.5,.62]],power:.86,n:16,shape:.066},
 torso:{rings:[[-.5,.70],[-.45,.79],[-.29,.79],[-.10,.81],[.10,.94],[.31,1.01],[.43,.89],[.5,.71]],power:.79,n:18,shape:.039},
 robe:{rings:[[-.5,1.00],[-.45,.985],[-.27,.90],[-.10,.84],[.063,.78],[.26,.78],[.39,.86],[.5,.80]],power:.79,n:18,shape:.067},
 band:{rings:[[-.5,.92],[-.43,1.00],[-.11,1.01],[.25,1],[.47,.98],[.5,.87]],power:.91,n:16,shape:.019},
 tip:{rings:[[-.5,.84],[-.43,1],[-.22,.81],[0,.58],[.24,.33],[.4,.16],[.5,.008]],power:.76,n:12,shape:.065},
 gem:{rings:[[-1,.015],[-.68,.49],[-.19,.87],[.045,1],[.28,.74],[.66,.40],[1,.012]],power:.74,n:8,shape:.041},
 panel:{rings:[[-.5,.29],[-.44,.405],[-.30,.48],[-.08,.51],[.24,.50],[.41,.43],[.5,.26]],power:.68,n:12,shape:.044},
 seam:{rings:[[-.5,.36],[-.44,.49],[-.27,.49],[-.11,.52],[.13,.51],[.39,.49],[.5,.30]],power:.86,n:10,shape:.024}
});
const cache=new Map();
const sp=(v,p)=>Math.sign(v)*Math.abs(v)**p;
function loft(id,{rings,n,power,shape}){
 const points=[],indices=[],uv=[];
 for(let row=0;row<rings.length;row++){
  const [y,r]=rings[row],u=row/(rings.length-1);
  for(let j=0;j<n;j++){
   const t=j*Math.PI*2/n,x=sp(Math.cos(t),power),z=sp(Math.sin(t),power);
   const scallop=1+shape*(.60*Math.cos(t*3+u*1.7)+.35*Math.sin(t*5-u*1.9));
   const taper=id==='robe'?1+.045*Math.cos(t*7+u*.9):1;
   points.push(x*r*scallop*taper+(u-.45)**2*shape*.36,y,z*r*scallop-(id==='cranium'?.14:shape*.72)*Math.sin(Math.PI*u));
   uv.push(j/n,u);
  }
 }
 for(let row=0;row<rings.length-1;row++)for(let k=0;k<n;k++){
  const a=row*n+k,b=row*n+((k+1)%n),c=b+n,d=a+n;
  indices.push(a,d,b,b,d,c);
 }
 for(const [last,normal] of [[0,-1],[rings.length-1,1]]){
  const base=points.length/3,o=last*n;points.push(0,rings[last][0],0);uv.push(.5,normal<0?0:1);
  for(let k=0;k<n;k++){const a=o+k,b=o+(k+1)%n; if(normal<0)indices.push(base,a,b);else indices.push(base,b,a);}
 }
 const g=new T.BufferGeometry();g.type='ROJFitted-'+id;g.name=g.type;
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 g.userData={factory:'r14-fitted-profile',semantic:id,profileRings:rings.length};
 return g;
}
export function fittedEnemyGeometry(type,name){
 const tag=String(name);let id;
 if(type==='sphere')id=/cranium|skull|muzzle/.test(tag)?'cranium':/foot\.|toe\.|paw\.|nose/.test(tag)?'paw':/binding|sleeve|gauntlet|hand\./.test(tag)?'joint':'volume';
 else if(type==='tube')id=/sleeve|trouser|forearm/.test(tag)?'sleeve':'limb';
 else if(type==='plate')id=/chest-shape|inner-tunic|pelvis-coat/.test(tag)?'torso':/mantle|shroud|trailing-panel|waist.panel/.test(tag)?'robe':'shell';
 else if(type==='disc'||type==='ring')id='band';
 else if(type==='cone')id='tip';
 else if(type==='diamond')id='gem';
 else id=/seam|strap|edge|slot/.test(tag)?'seam':'panel';
 if(!cache.has(id))cache.set(id,loft(id,profiles[id]));
 return cache.get(id);
}
