import {T} from './three.module-C0lSiERE.js';
export const MARCH=Object.freeze({height:500,length:8000,duration:2400,rows:4,columns:10,targetStep:210,revealDistance:90});
const PI=Math.PI,TAU=PI*2,pulse=x=>Math.sin(PI*Math.max(0,Math.min(1,x)));
const hash=n=>{const v=Math.sin((n+19)*12.9898)*43758.5453;return v-Math.floor(v)};
export function plan(seed=48){
 const {rows,columns,length,duration,targetStep}=MARCH,steps=Math.round(length/targetStep),step=length/steps;
 return Object.freeze({steps,step,period:duration/steps,giants:Array.from({length:rows*columns},(_,id)=>{
  const row=Math.floor(id/columns),column=id%columns;
  return Object.freeze({id,row,column,x:(column-4.5)*302+(row%2)*90+(hash(seed+id)-.5)*36,start:spanFor(row),delay:row*(duration/steps/4)+hash(seed+100+id)*4,width:0.91+hash(seed+200+id)*.18});
 })});
}
const spanFor=row=>680+row*355;
export function marchAt(spec,t,config){
 const elapsed=Math.max(0,Math.min(MARCH.duration,t-spec.delay)),distance=elapsed*MARCH.length/MARCH.duration,phase=distance/config.step;
 return {x:spec.x,z:spec.start-distance,left:footAt(phase,0,config.step),right:footAt(phase,1,config.step),phase,done:elapsed===MARCH.duration};
}
function footAt(phase,foot,step){
 const clock=(phase-foot)/2,index=Math.floor(clock),p=clock-index;
 const swing=Math.max(0,(p-.54)/.46),a=swing*swing*(3-2*swing);
 return {forward:(index*2+foot+2*a-phase)*step+step*.52,lift:pulse(swing)*37,contact:p<.54,contactIndex:index};
}
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const variantRows=[
 // label, shoulders, ribs, waist, pelvis, elevation, femur share, mass, head, spine lean, hands, feet
 ['Glacier Warden',1.16,1.24,1.06,1.11,226,.52,1.14,.99,.012,1.07,1.05],
 ['Rime Strider',.90,.93,.91,.83,238,.54,.86,.91,-.022,.90,1.0],
 ['Basin Keeper',1.04,1.18,1.31,1.19,211,.48,1.21,1.08,.017,1.07,1.13],
 ['North Moraine',1.23,1.13,.98,1.,223,.48,1.09,1.12,-.008,1.20,1.06],
 ['Icefall Pilgrim',.83,.81,.83,1.07,219,.46,.89,1.11,.031,.94,.96],
 ['Storm Back',1.19,1.27,1.09,.94,234,.51,1.13,1.03,.043,1.03,1.07],
 ['Pass Sentinel',.99,.99,.89,.96,231,.55,.99,.92,-.013,1.22,.91],
 ['Ridge Matron',1.03,1.04,1.03,1.27,218,.52,1.01,1.05,.019,1.,1.17],
 ['Crevasse Walker',.85,.88,.81,.92,233,.46,.87,.97,-.031,.88,1.09],
 ['Old Avalanche',1.14,1.34,1.2,1.18,214,.49,1.27,1.08,.056,1.12,1.23]
];
export const GIANT_ANATOMY_VARIANTS=Object.freeze(variantRows.map((r,id)=>{
 const [name,shoulder,rib,waist,pelvis,hip,femur,mass,head,lean,hand,foot]=r;
 return Object.freeze({id,name,shoulder,rib,waist,pelvis,hip,femur,mass,head,lean,hand,foot});
}));
export const GIANT_ANATOMY_PASSES=Object.freeze([
 '01 Proportions: ten measurable structural profiles around 500 m',
 '02 Torso: ribcage, abdominal taper, pelvis and centerline',
 '03 Elbows: continuous loft with smooth two-bone sleeve and forearm weights',
 '04 Knees: uninterrupted quadriceps, patella, calf and ankle skin',
 '05 Load path: solve planted targets, pelvis height and knee direction',
 '06 Foot and bracing: lengthened heel/forefoot, stable sole and ankle articulation',
 '07 Head and neck: connected clavicle-to-trapezius profile, temples and jaw',
 '08 Forearms and hands: thumb opposition and knuckles, ribbed cuffs',
 '09 Materials: skin, split hide, frost and engraved gear with anatomical gradients',
 '10 Character read: asymmetrical freeze scars and gear with bounded distance meshes'
]);
const vanilla=Object.freeze({...GIANT_ANATOMY_VARIANTS[0],shoulder:1,rib:1,waist:1,pelvis:1,hip:220,femur:.49,mass:1,head:1,lean:0,hand:1,foot:1});
const rgb=(hex)=>new T.Color(hex);
const PAL={hide:rgb(0x515260),skin:rgb(0x8aa2ad),frost:rgb(0xabdcea),brow:rgb(0x6b8291),fur:rgb(0x535e69),strap:rgb(0x6a4734),steel:rgb(0x576d78),boot:rgb(0x373a46)};
function expanded(rings,mid){
 if(!mid)return rings;
 const expanded=[];
 for(let i=0;i<rings.length-1;i++){
  expanded.push(rings[i]);const ring=[];
  for(let j=0;j<5;j++)ring.push(((rings[i][j]??0)+(rings[i+1][j]??0))*.5);
  expanded.push(ring);
 }
 expanded.push(rings.at(-1));return expanded;
}
function surface(source,n,seed,options={}){
 const {mid=false,material='skin',profile,weighted=0,detail=1,pass=10,silhouette=0}=options;
 const rings=expanded(source,mid),ps=[],cs=[],idx=[],bone=[],weights=[];
 const lo=rings[0][0],hi=rings.at(-1)[0],area=Math.max(.001,hi-lo);
 const v=new T.Color,c=new T.Color,skin=PAL.skin,hide=PAL.hide,frost=PAL.frost;
 for(let j=0;j<rings.length;j++){
  const [y,rx,rz,bend=0,lateral=0]=rings[j];
  for(let k=0;k<n;k++){
   const a=TAU*k/n, ca=Math.cos(a),sa=Math.sin(a),pitch=(y-lo)/area;
   const rib=(.55*Math.sin(a*3.0+pitch*60+seed*.007)+.31*Math.sin(a*8-pitch*107)+.14*Math.sin(a*14+pitch*254));
   const scar=pass>=10?Math.max(0,Math.sin(a*2.2+pitch*11+seed*.15)-.82)*Math.max(0,Math.sin(a*7-pitch*140)) : 0;
   const shape=1+(detail?.017:.011)*rib+(pass>=10?.065:0)*scar+silhouette*.025*Math.sin(a*2+pitch*10);
   ps.push(lateral+ca*rx*shape,y,bend+sa*rz*(2-shape));
   if(material==='arm')v.copy(pitch>.51?hide:skin);
   else if(material==='leg')v.copy(pitch>.55?hide:PAL.fur);
   else v.copy(PAL[material]??skin);
   if(pass>=9){
    const streak=.86+.14*(.53+.43*rib)+.12*Math.max(0,sa)+.03*Math.sin(a*8+pitch*35);
    v.multiplyScalar(streak);
    const ice=(material==='frost'?.62:material==='hide'||material==='boot'?.12:.22)*Math.max(0,rib+.34)*(.31+.69*Math.abs(ca))+(pass>=10?.31:0)*scar;
    v.lerp(frost,Math.min(.64,ice));
   }
   if(material==='leg' && Math.abs(y+weighted)<20)v.lerp(PAL.steel,.12);
   if(profile && pass>=10){
    c.setRGB(.56+profile.id*.018,.60+profile.id*.014,.70+profile.id*.014);
    v.lerp(c,.02+profile.id*.006);
   }
   cs.push(v.r,v.g,v.b);
   if(weighted){
    const jointRadius=material==='arm'?25:31,w=ease((-y-(weighted-jointRadius))/(2*jointRadius));
    bone.push(0,1,0,0);weights.push(1-w,w,0,0);
   }
  }
 }
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
  const a=j*n+k,b=j*n+(k+1)%n,c=b+n,d=a+n;idx.push(a,d,b,b,d,c);
 }
 for(let k=1;k<n-1;k++){const a=(rings.length-1)*n;idx.push(0,k,k+1,a,a+k+1,a+k)}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();
 if(weighted){
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bone,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 }
 return g;
}
const group=(parent,x=0,y=0,z=0)=>{
 const g=new T.Group;g.position.set(x,y,z);parent.add(g);return g;
};
function bone(parent,x=0,y=0,z=0){const b=new T.Bone;b.position.set(x,y,z);parent.add(b);return b;}
export function solveGiantLeg(upper,lower,hip,target){
 const y=Math.max(3,hip-target.lift),z=target.forward;
 const d=Math.sqrt(y*y+z*z),reach=Math.min(upper+lower-.005,d),dy=y*reach/d,dz=z*reach/d;
 const angle=Math.acos(Math.max(-1,Math.min(1,(upper*upper+lower*lower-reach*reach)/(2*upper*lower))));
 const lift=-Math.atan2(dz,dy)-Math.acos(Math.max(-1,Math.min(1,(upper*upper+reach*reach-lower*lower)/(2*upper*reach))));
 const knee=Math.PI-angle;
 return {lift,knee,foot:-lift-knee,reachError:Math.max(0,d-reach),actual:{y:hip-upper*Math.cos(lift)-lower*Math.cos(lift+knee),z:-upper*Math.sin(lift)-lower*Math.sin(lift+knee)}};
}
function limb(parent,origin,l1,l2,g,m,continuous,secondGeom){
 const branch=group(parent,...origin),upper=bone(branch),lower=bone(upper,0,-l1,0),end=bone(lower,0,-l2,0);
 if(continuous){
  const sk=new T.SkinnedMesh(g,m);branch.add(sk);branch.updateMatrixWorld(true);
  sk.bind(new T.Skeleton([upper,lower]));sk.frustumCulled=false;
 }else{
  upper.add(new T.Mesh(g,m));lower.add(new T.Mesh(secondGeom,m));
 }
 return {branch,upper,lower,end};
}
export function frostGiantKit(seed=48,detail=1,opts={}){
 const pass=Math.min(10,Math.max(1,opts.pass??10)),n=detail?18:10;
 const variant=GIANT_ANATOMY_VARIANTS[((opts.variant??(seed-48))%10+10)%10], spec=pass>=1?variant:vanilla;
 const {shoulder:sh,rib:ri,waist:wa,pelvis:pe,hip:H,femur:f,mass:ma,head:hd,lean,rear=0,hand:ha,foot:ft}=spec;
 const t=pass>=2,blend=pass>=9,base=H+7,jaw=pass>=7,arms=pass>=3,legs=pass>=4,footShape=pass>=6,grip=pass>=8;
 const lTotal=H,fem=lTotal*f,shin=lTotal-fem;
 const la=101+17*(sh-.9)+11*(H-223)/15,lb=96+9*(ma-.9),armEnd=-la-lb;
 const positionHipX=(t?42:39)*pe,upperY=365+(H-220)*.26,shoulderX=sh*77;
 const oldGrowth=new T.MeshStandardMaterial({color:0xffffff,roughness:blend?.87:.93,metalness:0,vertexColors:true});
 const frostMat=new T.MeshStandardMaterial({color:0xffffff,roughness:blend?.43:.71,metalness:blend?.12:.03,vertexColors:true});
 const eyeMat=new T.MeshStandardMaterial({color:0x93daed,emissive:0x75adc0,emissiveIntensity:.72,roughness:.45});
 const mats={oldGrowth,frostMat,eyeMat};
 const shape=(r,i,k='skin',weight=0,count=n,mid=false,sil=0)=>surface(r,count,seed*57+i,{
  mid,material:k,profile:spec,weighted:weight,detail,pass,silhouette:sil
 });
 const center=(y)=>t?((y-H)*lean):0;
 const torsoRings=[
  [H-43,36*pe,26*pe,0],[H-28,55*pe,37*pe,-1],[H-9,62*pe,40*wa,-3],
  [H+8,59*pe,38*wa,-2],[H+30,54*wa,33*wa,0],[H+51,56*wa,35*wa,3],
  [299,64*ri,42*ri,4],[326,76*ri,46*ri,4],[350,84*ri,48*ri,1],
  [371,82*sh,43*ri,-2],[387,69*sh,34*ri,-4],[399,39*hd,27*ri,-6],
  [409,28*hd,24*hd,-5]
 ].map(([y,a,b,c])=>[y,a,b,c+center(y)]);
 const torsoSimple=[[H-34,42*pe,33],[H,57*pe,40],[H+43,53*wa,35],[312,64*ri,42],[350,86*ri,48],[382,96*sh,42],[411,37,27]];
 const armRings=[
  [armEnd-9,15,13,0],[armEnd+4,17,15,2],[armEnd+20,20,19,2],
  [-la-52,24,22,0],[-la-33,28,23,-2],[-la-15,27,24,-3],[-la+3,25,24,-2],
  [-la+29,32,30,2],[-la+52,35,32,3],[-la+72,37,33,2],[-la+94,35,33,0],[15,28,27,0]
 ].sort((a,b)=>a[0]-b[0]).map(([y,x,z,c])=>[y,x*ma,z*ma,c]);
 const armOld=[[-la-10,21*ma,18*ma],[-la+7,24*ma,22*ma],[-61,31*ma,29*ma],[-22,36*ma,30*ma],[8,30*ma,24*ma]];
 const foreOld=[[-lb-4,14*ma,12*ma],[-lb+12,19*ma,17*ma],[-44,26*ma,23*ma],[-9,23*ma,20*ma],[7,17*ma,16*ma]];
 const legRings=[
  [-lTotal-8,19,18,-1],[-lTotal+6,21,20,-2],[-lTotal+27,23,25,-4],
  [-fem-shin*.54,29,29,-6],[-fem-shin*.30,31,29,-3],[-fem-9,28,27,2],[-fem+6,29,29,3],
  [-fem+fem*.26,33,33,0],[-fem+fem*.53,39,39,-1],[-fem+fem*.78,40,38,-2],[0,34,32,-3],[11,26,25,-5],[21,16,18,-9]
 ].sort((a,b)=>a[0]-b[0]).map(([y,x,z,c])=>[y,x*ma,z*ma,c]);
 const legOld=[[-fem-9,24*ma,23*ma],[-fem+9,30*ma,26*ma],[-fem*.64,38*ma,35*ma],[-fem*.26,42*ma,36*ma],[8,33*ma,31*ma]];
 const shinOld=[[-shin-4,18*ma,18*ma],[-shin+12,24*ma,23*ma],[-shin*.52,29*ma,28*ma],[-shin*.29,30*ma,29*ma],[7,26*ma,26*ma]];
 const torso=shape(t?torsoRings:torsoSimple,1,'hide',0,n,!!detail,1);
 const arm=shape(arms?armRings:armOld,2,arms?'arm':'hide',arms?la:0,n,!!detail), fore=arms?null:shape(foreOld,3);
 const leg=shape(legs?legRings:legOld,4,legs?'leg':'hide',legs?fem:0,n,!!detail), calf=legs?null:shape(shinOld,5,'fur');
 const footRings=[[0,23,43,17],[4,25,51,21],[9,28,55,23],[18,26,52,20],[30,24,43,14],[43,20,32,8],[47,16,18,0]];
 const boot=shape((footShape?footRings:[[0,23,39,14],[6,26,45,16],[26,23,40,14],[45,17,19,0]]).map(([y,rx,rz,c])=>[y,rx*ft,rz*ft,c*ft]),6,'boot',0,n,!!detail);
 const shinWrap=footShape?shape([[16,22*ft,22*ft,1],[25,25*ft,25*ft,2],[37,23*ft,22*ft,0],[45,20*ft,20*ft,-1]],7,'strap'):null;
 const rawHead=jaw?[[398,25,21,-4],[411,26,21,-3],[425,29,25,2],[440,33,29,4],[456,37,31,3],[472,39,33,-2],[487,33,28,-4],[496,21,22,-4],[500,.4,.4,-5]]:[[406,26,22],[425,31,25],[445,40,31],[468,42,32],[491,27,21],[500,.4,.4,-4]];
 const head=shape(rawHead.map(([y,x,z,b])=>[500-(500-y)*(1+(hd-1)*.26),x*hd,z*hd,(b??0)+center(y)]),8,'skin',0,n,!!detail);
 const cheek=shape([[418,11,8],[435,23,14],[447,31,15],[461,28,12],[471,13,4]],9,'brow',0,n);
 const nose=shape([[444,3,4],[449,9,13],[455,10,15],[462,7,9],[467,5,4]],10,'skin');
 const brow=shape([[457,13,9],[463,17,9],[470,16,3]],11,'brow');
 const eyes=shape([[457,4,3],[460,7.2,4.7],[464,3,2]],12,'frost',0,10);
 const beard=shape([[jaw?385:396,1,.5],[400,10,9,10],[415,15,14,9],[429,25,17,8],[440,30,19,5],[447,26,11,0]],13,'fur',0,n,!!detail);
 const shoulderIce=shape([[-9,6,4],[-2,12,8],[16,15,10],[35,12,8],[48,6,4],[63,.55,.55]],14,'frost');
 const collar=shape([[375,55,29,-6],[382,70,35,-3],[393,67,34,-3],[409,28,24,-2]],15,'fur');
 const straps=shape([[H-13,58*pe,39*wa,0],[H-10,64*pe,41*wa,0],[H+3,64*pe,41*wa,-1],[H+7,57*pe,40*wa,-1]],16,'strap');
 const claw=shape([[-42,10,7,2],[-35,19,10,4],[-18,22,13,2],[-3,17,13,0],[5,14,10,0]].map(([y,x,z,c])=>[y*ha,x*ha,z*ha,c*ha]),17,'skin',0,n,!!detail);
 const digit=grip?shape([[-20,2.7,2.9],[-12,4.4,4.2],[ -3,4.8,4.5],[2,4,3.5]],18,'skin',0,detail?10:7):null;
 const thumb=grip?shape([[-22,3.8,3.5],[-16,5.3,4.8],[-8,6.8,6.1],[6,7.5,6.2]],19,'skin',0,detail?10:7):null;
 const bracer=grip?shape([[4,20*ma,18*ma],[12,22*ma,21*ma],[35,26*ma,24*ma],[41,25*ma,23*ma]],20,'steel'):null;
 const mantle=pass>=10?shape([[H-13,45*pe,5,19],[H+18,64*pe,10,13],[276,70*ri,12,9],[316,86*ri,16,-1],[354,88*sh,16,-1],[380,80*sh,11,-3],[401,38,6,-5]],21,'fur',0,n,false,1):null;
 const totem=pass>=10?shape([[-11,7,5],[-8,10,7],[11,10,7],[15,8,6]],22,'steel',0,10):null;
 const chestIce=pass>=10?shape([[-6,3,4],[8,10,8],[16,7,6],[27,.2,.2]],23,'frost',0,10):null;
 function m(parent,g,name,x=0,y=0,z=0,color=oldGrowth){
  if(!g)return null;const mesh=new T.Mesh(g,color);mesh.position.set(x,y,z);mesh.name=name;parent.add(mesh);return mesh;
 }
 return {
  variant:spec,pass,
  build(marchSpec={width:1,id:0}){
   const root=new T.Group(),body=group(root);root.name='Frost Giant / '+spec.name+' / '+marchSpec.id;root.scale.x=marchSpec.width;
   m(body,torso,'Thorax and pelvis');m(body,head,'Neck, jaw and skull');
   if(jaw)m(body,cheek,'Carved cheek and maxilla',0,0,19*hd);
   m(body,nose,'Nasal bridge',0,0,29*hd+center(451));
   m(body,beard,'Ice-matted beard',0,0,28*hd+center(425));
   m(body,collar,'Hide mantle collar',0,0,-9);
   m(body,straps,'Torso harness');
   if(mantle)m(body,mantle,'Asymmetrical tattered mantle',spec.id%2?7:-5,0,-37*ri);
   if(totem){
    const buckle=m(body,totem,'Hammered harness clasp',-4,H,41*wa);buckle.rotation.z=.14;
    const clip=m(body,chestIce,'Charm of rime',4+spec.id*.7,334,44*ri,frostMat);clip.rotation.z=.45;
   }
   const a=[],l=[];
   for(const s of [-1,1]){
    m(body,brow,'Supraorbital ridge',s*19*hd,0,26*hd+center(460));
    m(body,eyes,'Rime eye',s*17*hd,0,35*hd+center(458),eyeMat);
    const ax=limb(body,[s*shoulderX,upperY,center(upperY)],la,lb,arm,oldGrowth,arms,fore);
    const gx=limb(body,[s*positionHipX,H,0],fem,shin,leg,oldGrowth,legs,calf);
    ax.branch.rotation.z=s*(.10+.11*(sh-.8));ax.upper.rotation.y=s*.11;
    const iceCount=pass>=10?(detail?3+spec.id%2:2):(detail?3:1);
    for(let i=0;i<iceCount;i++){
     const ice=m(ax.branch,shoulderIce,'Layered shoulder ice',s*(12+10*i),11-9*i,-i*2.7,frostMat);
     ice.rotation.z=-s*(.31+.20*i);ice.scale.setScalar(.81-i*.094+.044*Math.sin(spec.id+i+s));
    }
    m(ax.end,claw,'Palm and fingers');
    if(thumb){
     const j=m(ax.end,thumb,'Opposing thumb',-s*14*ha,-17*ha,4*ha);
     j.rotation.z=-s*.57;j.rotation.x=-.24;
     // Calibrated overlapping digit roots, graduated length and knuckle sweep.
     if(detail)for(let i=0;i<4;i++){
      const d=m(ax.end,digit,'Digit '+i,s*(-12+8*i)*ha,-33*ha,(2-i*.6)*ha);
      d.scale.setScalar(ha*(.67+.22*Math.sin((i+.7)*Math.PI/4)));d.rotation.x=-.18-.12*i;
     }
     m(ax.end,bracer,'Forged wrist brace');
    }
    m(gx.end,boot,'Heel and forefoot');
    if(shinWrap)m(gx.end,shinWrap,'Ankle wrap');
    a.push(ax);l.push(gx);
   }
   let lastFeet=null;
   function pose(state){
    const feet=[state.left,state.right];
    const hipAt=pass>=5?Math.min(H-6,...feet.map(v=>v.lift+Math.sqrt(Math.max(25,(lTotal-2.7)**2-v.forward*v.forward)))):H-12;
    // Keep the frontal pelvis centered over the midpoint of the supporting feet.
    body.position.y=hipAt-H;
    const phase=Number.isFinite(state.phase)?state.phase:0;
    const duty=feet[0].contact&&!feet[1].contact?-1:feet[1].contact&&!feet[0].contact?1:0;
    for(let i=0;i<2;i++){
     const v=feet[i],q=solveGiantLeg(fem,shin,hipAt,v),h=l[i];
     h.upper.rotation.x=q.lift;h.lower.rotation.x=q.knee;h.end.rotation.x=q.foot;
     const swing=Math.cos((phase+i)*PI);
     a[i].upper.rotation.x=swing*(pass>=5?.36:.44);
     a[i].lower.rotation.x=-.19-(pass>=5?.10:0)*Math.max(0,-swing);
     a[i].end.rotation.x=pass>=8?.08*swing:0;
    }
    lastFeet={hipHeight:hipAt,support:duty,targets:feet,solved:feet.map(v=>solveGiantLeg(fem,shin,hipAt,v))};
   }
   const measure=()=>({
    nominalHeight:500,hip:H,hipWidth:positionHipX*2*root.scale.x,shoulder:shoulderX*2*root.scale.x,head:hd,legLength:lTotal,
    variant:spec.id,pass,feet:lastFeet,skinned:arms&&legs?4:arms?2:0,
    triangles:(()=>{let n=0;root.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3});return n})()
   });
   const contactSide=i=>((i===0?1:-1)*positionHipX)*root.scale.x;
   const contactFoot=()=>({width:28*ft*root.scale.x,length:55*ft,centre:23*ft});
   // Optional sea-physics adapter over the kit's existing skeleton. The inland
   // creator, animation, bone lengths and material bindings are untouched.
   const pivotAt=new T.Vector3(0,H,0), delta=new T.Vector3(), bootNow=new T.Vector3(),
    invRoot=new T.Matrix4(), plantTarget=[new T.Vector3(),new T.Vector3()], previousPlant=[false,false];
   function resetPhysics(){
    resetTransforms();previousPlant.fill(false);
   }
   function physics(motion,baseline){
    resetTransforms();
    pose(baseline);
    if(!motion?.blend||motion.phase==='neutral'){previousPlant.fill(false);return;}
    const value=(k)=>Number.isFinite(motion[k])?motion[k]:0;
    // Rotate the visible chassis around the pelvis, not the seabed.
    body.rotation.set(value('pitch'),value('twist'),value('roll'),'YXZ');
    delta.copy(pivotAt).sub(bootNow.copy(pivotAt).applyQuaternion(body.quaternion));
    body.position.add(delta);body.position.y-=value('sink');
    for(let i=0;i<2;i++){
     const suffix=i===0?'L':'R', hand=a[i],leg=l[i],side=i===0?-1:1;
     hand.upper.rotation.x+=value('arm'+suffix);hand.upper.rotation.z=value('spread'+suffix);
     hand.upper.rotation.y=side*.11+value('twist')*.51;
     hand.lower.rotation.x+=value('elbow'+suffix);hand.end.rotation.x-=value('elbow'+suffix)*.09;
     leg.upper.rotation.x+=value('hip'+suffix);leg.lower.rotation.x+=value('knee'+suffix);leg.end.rotation.x+=value('ankle'+suffix);
    }
    // A boot that remains planted has a spatial target in the authoritative
    // root frame. Correct the body locally, capped so island control stays visual.
    root.updateMatrixWorld(true);invRoot.copy(root.matrixWorld).invert();
    delta.set(0,0,0);let count=0;
    for(let i=0;i<2;i++){
     const planted=!!motion.plant?.[i];l[i].end.getWorldPosition(bootNow).applyMatrix4(invRoot);
     if(planted&&!previousPlant[i])plantTarget[i].copy(bootNow);
     if(planted){delta.x+=plantTarget[i].x-bootNow.x;delta.z+=plantTarget[i].z-bootNow.z;count++;}
     previousPlant[i]=planted;
    }
    if(count){body.position.x+=Math.max(-24,Math.min(24,delta.x/count))*.67;
      body.position.z+=Math.max(-24,Math.min(24,delta.z/count))*.67;}
   }
   function resetTransforms(){
    body.rotation.set(0,0,0);body.position.x=body.position.z=0;
    for(let i=0;i<2;i++){a[i].upper.rotation.z=0;a[i].upper.rotation.y=(i===0?-1:1)*.11;}
   }
   return {root,pose,measure,contactSide,contactFoot,physics,resetPhysics};

  },
  triangles: [torso,arm,fore,leg,calf,boot,head,nose,brow,eyes,beard,shoulderIce,collar,straps,claw].filter(Boolean).reduce((a,g)=>a+g.index.count/3,0)
 };
}
