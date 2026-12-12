import {canopyLayout,appendCanopy} from './tower-canopy-kit.mjs';
export const TOWER_SCALE=Object.freeze({referencePlayerMeters:1.8, targetRatio:100, nominalHeight:180});
const tau=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const norm=(x,y,z)=>{const n=Math.hypot(x,y,z)||1;return [x/n,y/n,z/n];};
export const towerSeed=(s)=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
function stream(seed){let h=seed>>>0||1;return ()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)/4294967296;};}
function lineDist(x,z,a,b){const dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[2]-dz*t);}
const routeClear=(x,z,rs)=>Math.min(Infinity,...rs.map(r=>Math.min(...r.points.slice(1).map((p,i)=>lineDist(x,z,r.points[i],p)))-r.width));
export function towerPlan(region,heightAt,lots=[],seed=90121){
 const rng=stream(towerSeed(region.id+':'+seed)), result=[];
 const limit=Math.min(region.terrain.lim-10,88);
 const isTown=region.id==='hymirs-hall';
 const valid=(x,z,radius)=>{
  const route=routeClear(x,z,region.routes);
  if(route<radius+1.25)return null;
  if(region.sites.some(q=>Math.hypot(q.x-x,q.z-z)<radius+(q.radius??3)+3))return null;
  if((region.props??[]).some(q=>Math.hypot(q.x-x,q.z-z)<radius+(q.radius??0)+.8))return null;
  if(lots.some(q=>Number.isFinite(q.x)&&Number.isFinite(q.z)&&Math.hypot(x-q.x,z-q.z)<radius+Math.hypot(q.w??3,q.d??3)*.5+1.4))return null;
  if(result.some(q=>Math.hypot(x-q.x,z-q.z)<radius+q.radius+8))return null;
  const s=heightAt(x,z);if(!Number.isFinite(s?.height)||s.wet||s.bridge)return null;
  const foot=[s,...[-1,1].flatMap(a=>[-1,1].map(b=>heightAt(x+radius*a*.69,z+radius*b*.69)))];
  if(foot.some(q=>!Number.isFinite(q?.height)||q.wet||q.bridge))return null;
  const bottom=Math.min(...foot.map(q=>q.height));
  if(s.height-bottom>1.95||Math.max(...foot.map(q=>q.height))-s.height>1.95)return null;
  return {y:s.height,embed:s.height-bottom+.25,trailClearance:route-radius};
 };
 let attempts=0;
 for(let band=0;band<3;band++)for(let i=0;i<42&&result.length<31;i++){
  const angle=(i/42)*tau+band*.39+(rng()-.5)*.15;
  const distance=mix(isTown?35:19,limit*.87,band*.42)+(rng()-.5)*7;
  const x=Math.cos(angle)*distance,z=Math.sin(angle)*distance;
  if(Math.abs(x)>limit||Math.abs(z)>limit)continue;
  let radius=mix(2.8,4.7,rng());attempts++;
  const e=valid(x,z,radius);if(!e)continue;
  const height=result.length===0?TOWER_SCALE.nominalHeight:mix(139,188,rng());
  const stretched=result.length>0&&towerSeed(region.id+':crown:'+result.length)%5===0?height*1.21:height;
  result.push({id:'r48-'+region.id+'-'+result.length,x,z,height:stretched,radius,seed:(rng()*4294967295)>>>0,...e});
 }
 return {region:region.id,reference:TOWER_SCALE,attempts,trees:result};
}
const bark=[.105,.047,.022], dark=[.046,.108,.057], green=[.105,.207,.088], gold=[.176,.245,.10];
export function buildTower(tree,detail=1){
 const rng=stream(tree.seed), pos=[],color=[],tris=[];
 const H=tree.height,R=tree.radius, phase=rng()*tau, twist=(rng()-.5)*.51;
 const leanX=(rng()-.5)*H*.065,leanZ=(rng()-.5)*H*.065;
 const add=(x,y,z,col,f=1)=>{pos.push(x,y,z);color.push(...col.map(v=>v*f));return pos.length/3-1;};
 const center=t=>[leanX*t*t+Math.sin(t*6+phase)*R*t*.39,leanZ*t*t+Math.cos(t*5+phase)*R*t*.32];
 const rad=t=>R*(.64*Math.pow(Math.max(.001,1-t),.79)+.30*Math.exp(-t*58)+.06*(1-t));
 const aRing=detail?20:11,bRing=detail?28:15;
 for(let k=0;k<=bRing;k++){
  const t=k/bRing,p=center(t), y=k===0?-tree.embed:t*H;
  for(let j=0;j<aRing;j++){
   const a=j*tau/aRing+twist*t, fluting=(Math.sin(a*5+phase)*.07+Math.cos(a*9-phase)*.035)*(1-.57*t), foot=Math.exp(-t*31)*(.12+.14*Math.sin(a*4+phase));
   const r=Math.min(R,rad(t)*(1+fluting+foot+Math.sin(k*.63+phase+j*.52)*.032)), light=.74+.43*rng()+.22*Math.sin(j*2.3+t*5)**2;
   add(p[0]+r*Math.cos(a),y,p[1]+r*Math.sin(a),bark,light);
  }
  if(k>0)for(let j=0;j<aRing;j++){const a=(k-1)*aRing+j,b=(k-1)*aRing+(j+1)%aRing,c=k*aRing+j,d=k*aRing+(j+1)%aRing;tris.push(a,c,b,b,c,d);}
 }
 const next=(x,y,z,col)=>add(x,y,z,col,.88+rng()*.26);
 const branch=(a,b,r0,r1)=>{
  const axis=norm(b[0]-a[0],b[1]-a[1],b[2]-a[2]), left=norm(-axis[2],0,axis[0]), up=[axis[1]*left[2]-axis[2]*left[1],axis[2]*left[0]-axis[0]*left[2],axis[0]*left[1]-axis[1]*left[0]];
  const count=detail?6:4,start=pos.length/3;
  for(const [p,R] of [[a,r0],[b,r1]])for(let i=0;i<count;i++){
    const c=Math.cos(i*tau/count),s=Math.sin(i*tau/count);next(p[0]+R*(left[0]*c+up[0]*s),p[1]+R*(left[1]*c+up[1]*s),p[2]+R*(left[2]*c+up[2]*s),bark);
  }
  for(let i=0;i<count;i++){const j=(i+1)%count;tris.push(start+i,start+j,start+count+i,start+j,start+count+j,start+count+i);}
 };
 const needles=(x,y,z,a,len,width,up,seed)=>{
  const dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
  const t=next(x+dx*len,Math.min(H*.997,y+up),z+dz*len,seed>.74?gold:green);
  const l=next(x+sx*width,y-width*.25,z+sz*width,dark),r=next(x-sx*width,y-width*.25,z-sz*width,green);
  const m=next(x+dx*len*.20,y+width*.70,z+dz*len*.20,green);
  const down=next(x+dx*len*.16,y-width*.52,z+dz*len*.16,dark);
  tris.push(l,m,t,m,r,t,r,down,t,down,l,t,l,r,m,r,l,down);
 };
 for(let k=0;k<(detail?9:5);k++){
  const t=.075+k*.028+rng()*.019,c=center(t),a=phase+k*2.399,dx=Math.cos(a),dz=Math.sin(a);
  const r=rad(t),len=r*mix(.30,.95,rng());
  branch([c[0]+dx*r*.89,t*H,c[1]+dz*r*.89],[c[0]+dx*(r+len),t*H+len*.37,c[1]+dz*(r+len)],r*.14,r*.045);
 }
 const tiers=detail?16:9;
 for(let k=0;k<tiers;k++){
  const t=.28+(k/(tiers-1))*.68+(rng()-.5)*.011,th=phase+k*2.4,p=center(t), y=t*H;
  const envelope=Math.pow(Math.max(.02,1-t),.76)*Math.sin(((t-.20)/.81)*Math.PI*.82+.48);
  const limbs=(detail?5:3)+(rng()>.65?1:0);
  for(let j=0;j<limbs;j++){
   const a=th+j*tau/limbs+(rng()-.5)*.37, dx=Math.cos(a),dz=Math.sin(a),L=H*.130*envelope*mix(.68,1.13,rng());
   const start=[p[0]+dx*rad(t)*.63,y+(rng()-.5)*2.8,p[1]+dz*rad(t)*.63];
   const mid=[start[0]+dx*L*.54,start[1]-L*.09,start[2]+dz*L*.54];
   const end=[start[0]+dx*L,start[1]+L*.035,start[2]+dz*L];
   const thick=rad(t)*.34;
   branch(start,mid,thick,thick*.46);branch(mid,end,thick*.46,.06);
   const count=detail?8:4;
   for(let q=0;q<count;q++){
    const u=(q+.95)/(count+.2),bias=(q%2===0?1:-1);
    const x=mix(start[0],end[0],u),z=mix(start[2],end[2],u), yy=y-Math.sin(Math.PI*u)*L*.092;
    const a2=a+bias*mix(.33,1.46,rng()), len=L*mix(.22,.49,rng())*(1-u*.48);
    needles(x,yy,z,a2,len,L*mix(.048,.105,rng()),len*.33,rng());
    if(detail)needles(x+dx*len*.22,yy-.6,z+dz*len*.22,a2-bias*.45,len*.67,L*.066,len*.25,rng());
   }
  }
 }
 // Keep the crown a tapered aerial silhouette even at the far LOD.
 for(let k=0;k<6;k++){const t=.945+k*.009,p=center(t);needles(p[0],H*t,p[1],phase+k*2.4,H*(.025-.002*k),H*.006,H*.035,rng());}
 const canopy=canopyLayout(tree,{center,radius:rad});
 const vegetation=appendCanopy({layout:canopy,detail,add,tri:tris,branch});
 return {position:pos,color,index:tris,height:H,triangles:tris.length/3,vegetation:{...vegetation,boughs:canopy.boughs.length}};
}
export function constrainTowers(trees,position,velocity,previous){
 let p=position,v=velocity;
 for(const t of trees){
  const r=t.radius*.83+.34,dx=p.x-t.x,dz=p.z-t.z,d=Math.hypot(dx,dz);
  if(d>=r)continue;
  const n=d>1e-6?[dx/d,dz/d]:norm(previous.x-t.x||.001,0,previous.z-t.z).filter((x,k)=>k!==1);
  const dot=(v.x??0)*n[0]+(v.z??0)*n[1];
  p={...p,x:t.x+n[0]*(r+.003),z:t.z+n[1]*(r+.003)};
  if(dot<0)v={...v,x:(v.x??0)-dot*n[0],z:(v.z??0)-dot*n[1]};
 }
 return {position:p,velocity:v};
}
