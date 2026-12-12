import {T as T3} from './three.module-C0lSiERE.js';
import {seeded,relicIds} from './relic-quest-state.mjs';
import {octaveSine,spanCourses,gyroidField,fieldMesh,clamp} from './relic-quest-fields.mjs';
export const THREE=T3;
const T=T3,V=(x,y,z)=>new T.Vector3(x,y,z),tau=2*Math.PI;
const m=(color,roughness,metalness=0,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra,flatShading:false});
const p=(group,name,geo,mat,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,mat);o.name=name;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;group.add(o);return o;};
// A real light-catching bevel, with matching analytic vertex normals across the six face grids.
export function bevelBox(w,h,d,radius=.011){
 const hlf=[w/2,h/2,d/2],r=Math.min(radius,Math.min(...hlf)*.40),core=hlf.map(v=>v-r);
 const rings=hlf.map((v,i)=>[-v,-core[i],core[i],v]), pos=[],nrm=[],idx=[];
 for(let dim=0;dim<3;dim++)for(const sign of [-1,1]){
   const u=(dim+1)%3,v=(dim+2)%3,base=pos.length/3;
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const q=[0,0,0];q[dim]=sign*hlf[dim];q[u]=rings[u][i];q[v]=rings[v][j];
    const c=q.map((x,k)=>clamp(x,-core[k],core[k])), n=q.map((x,k)=>x-c[k]),l=Math.hypot(...n);
    for(let k=0;k<3;k++){pos.push(c[k]+r*n[k]/l);nrm.push(n[k]/l);}
   }
   for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    const a=base+j*4+i,b=a+1,c=a+4,d=c+1;
    if(sign>0)idx.push(a,b,c,b,d,c);else idx.push(a,c,b,b,c,d);
   }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
 geo.setIndex(idx);
 return geo;
}
const box=(g,n,mat,x,y,z,w,h,d)=>p(g,n,bevelBox(w,h,d),mat,x,y,z);
export const altarDimensions=Object.freeze({spring:2.68,archRise:1.40,ringCenter:2.68,minHeight:4.45,maxHeight:4.62});
function loop(g,n,mat,x,y,z,r,tube){return p(g,n,new T.TorusGeometry(r,tube,8,40),mat,x,y,z);}
function pipe(g,n,mat,points,r){return p(g,n,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),Math.max(8,points.length*3),r,6),mat);}
function skin(g,n,mat,rows,seed,sides=24,baseMaterial=null,baseRows=0,relief=null){
 const bands=octaveSine(seed,n+' strata'),small=octaveSine(seed,n+' grit'),pos=[],idx=[],c=[];
 for(const [x,y,z,rx,rz] of rows)for(let j=0;j<sides;j++){
   const a=tau*j/sides, ca=Math.cos(a),sa=Math.sin(a);
   const phase=.29*ca+.73*sa, scroll=3.3*y;
   const wiggle=relief?relief(ca,y,sa):0;
   const k=1+.086*bands(4*phase,scroll)+.034*small(8*phase,scroll*.7)+.016*wiggle;
   pos.push(x+rx*ca*k,y,z+rz*sa*k);
   const v=clamp(.79+.145*bands(7*phase,scroll)+.09*small(11*phase,scroll)+.026*wiggle,.55,1);c.push(v,v,v);
 }
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<sides;j++){
   const a=i*sides+j,b=i*sides+(j+1)%sides;idx.push(a,a+sides,b,b,a+sides,b+sides);
 }
 // End the profiles with true caps rather than leaving holes at the ends.
 const cap=sides*(rows.length-1), capCount=(sides-2)*3;
 const bottom=Array.from({length:sides-2},(_,i)=>[0,i+1,i+2]).flat();
 if(baseMaterial)idx.splice(sides*6*baseRows,0,...bottom); else idx.push(...bottom);
 for(let j=1;j<sides-1;j++)idx.push(cap,cap+j+1,cap+j);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.setIndex(idx);geo.computeVertexNormals();mat.vertexColors=true;
 if(baseMaterial){
  baseMaterial.vertexColors=true;
  const split=sides*6*baseRows+capCount;
  geo.addGroup(0,split,1);geo.addGroup(split,idx.length-split,0);
  return p(g,n,geo,[mat,baseMaterial]);
 }
 return p(g,n,geo,mat);
}
function castGyroid(g, name, seed, material, xyz, size, options, resolution=16){
 const {field}=gyroidField(seed,name,options),{positions,normals,indices}=fieldMesh(field,resolution);
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
 geo.setIndex(indices);
 const result=p(g,name,geo,material,...xyz);
 result.scale.set(...size);
 return result;
}
function actualArch(g,seed,mat){
 const wave=octaveSine(seed,'arch joint spacing'), face=octaveSine(seed,'arch chisel face'), courses=spanCourses(11,Math.PI,wave,.16);
 const y=altarDimensions.spring,H=altarDimensions.archRise,inner=1.01,outer=1.32;
 for(let i=0;i<courses.length;i++){
  const {start,length,center}=courses[i],gap=.009;
  const edge=outer+.038*face(i),middle=(inner+edge)*.5;
  const depth=.375+.017*face(i,.54);
  const geo=bevelBox((length-gap*2)*middle,edge-inner,depth,.018);
  const {position,normal}=geo.attributes;
  for(let k=0;k<position.count;k++){
   const a=center+position.getX(k)/middle,r=middle+position.getY(k),sn=Math.sin(a),cs=Math.cos(a);
   position.setXYZ(k,r*cs,y+H*r*sn,position.getZ(k)-.153);
   const u=normal.getX(k)*middle/r,v=normal.getY(k);
   const n=V(v*cs-u*sn,(v*sn+u*cs)/H,normal.getZ(k)).normalize();
   normal.setXYZ(k,n.x,n.y,n.z);
  }
  for(let k=0,index=geo.index.array;k<index.length;k+=3){const t=index[k+1];index[k+1]=index[k+2];index[k+2]=t;}
  const w=p(g,i===5?'arch keystone':'fitted arch wedge',geo,mat);
  w.userData={start:start+gap,end:start+length-gap,center};
 }
}
function etch(g,mat,x,y,z,k,s=.1){const a=s*(k%2?.8:1.15);pipe(g,'engraved rune',mat,[[x-a,y,z],[x,y+s,z],[x+a,y,z],[x,y-s,z]],s*.11);}
function stone(g,seed,r){
 const host=m(new T.Color().setHSL(.48+r()*.06,.28,.185),.86);
 const local=gyroidField(seed,'stone fracture',{pitch:4.1});
 skin(g,'fractured magnetite',host,[[0,0,0,.19,.14],[-.04,.1,0,.395,.32],[.04,.29,0,.43,.34],[.02,.47,.01,.32,.29],[-.1,.56,0,.22,.19]],seed,24,null,0,local.sample);
 const seam=m(0x52b7a4,.52,.20,{emissive:0x156a55,emissiveIntensity:.68});
 castGyroid(g,'exposed gyroid mineral',seed,seam,[.055,.313,.310],[.227,.173,.092],{pitch:3.65,thickness:.30},14);
 const vein=octaveSine(seed,'mineral hairline');
 for(let i=0;i<3;i++){
  const a=.144+i*.115, points=Array.from({length:11},(_,j)=>{
   const t=j/10,x=-.24+.48*t,y=a+.018*vein(j*.65,i*2)+.013*local.sample(t,i*.24,.2);
   const z=(.296+.040*Math.sin(y*7.34))*Math.sqrt(Math.max(.1,1-(x/.422)**2))+.008;
   return [x,y,z];
  });
  pipe(g,'secondary mineral hairline',seam,points,.0033+i*.0007);
 }
 const inlay=m(0xa48659,.56,.63);
 for(let i=0;i<6;i++){
  const t=i*tau/6,wave=octaveSine(seed,'collar studs'),v=.032+wave(i)*.007;
  const stud=p(g,'beaten collar rivet',new T.SphereGeometry(v,10,6),inlay,.365*Math.cos(t),.108,.365*Math.sin(t));
  stud.scale.set(1,.68,.85);stud.rotation.y=-t;
 }
 const band=m(0xae865a,.56,.71);loop(g,'battered bronze collar',band,0,.1,0,.34,.032).rotation.x=Math.PI/2;
}
function fang(g,seed,r,charged){
 const ivory=m(charged?0xc2e6f6:0xcdb694,.32,.02);
 const shape=gyroidField(seed,'ivory curvature',{pitch:3.2});
 const bend=.32+r()*.12, flex=octaveSine(seed,'longitudinal enamel');
 const root=m(0x756066,.81);
 const gum=[[0,0,0,.128,.079],[0,.072,0,.187,.125],[0,.166,0,.241,.164]];
 const profile=t=>[bend*t*t+.033*t*shape.sample(t,.23,.1),.22+t*1.28,.12*t*t+.022*t*shape.sample(.26,t,.49),.021+.207*(1-t)**.87,.014+.143*(1-t)**1.1];
 const enamel=Array.from({length:29},(_,i)=>profile(i/28));
 skin(g,'continuous root and enamel',ivory,[...gum,...enamel],seed,30,root,2,shape.sample);
 const vein=m(charged?0x8fdfff:0x785e4e,.42,0,charged?{emissive:0x1a80ff,emissiveIntensity:1.35}:{});
 for(let j=0;j<4;j++){const a=j*tau/4+.14+flex(j)*.22;pipe(g,'longitudinal enamel groove',vein,[.02,.12,.23,.37,.51,.63,.74].map(t=>{
  const [x,y,z,rx,rz]=profile(t),twist=a+.20*flex(j,t*6)*t,scale=1+.06*flex(j,t*4);
  return [x+Math.cos(twist)*rx*scale,y,z+Math.sin(twist)*rz*scale];}),.0065);}

}
export function prismBoreRadius(angle,z,seed=147){
 const u=Math.min(1,Math.abs(z)/.151),p=(seed%7919)*.0174533;
 // Six primary gem lobes followed by 12, 24 and 48 smaller cuts. The bore
 // tightens in the middle and tapers open at both ends without a hidden plug.
 const facets=[6,12,24,48].reduce((v,k,i)=>v+Math.cos(k*angle+p*(i+1)+u*(1.2+i*.61))*(.0031*.46**i),0);
 const g=Math.min(1,Math.abs(Math.cos(6*angle+p)));
 return .047+.036*u**1.53+facets*(.40+.60*u)+.0017*g*u;
}
export function makePrismArtifact(seed=147){
 const g=new T.Group();g.name='Glacial Prism · open convex gem bore';
 const pos=[],idx=[],attributes=[],sides=96;
 const profile=[[-.155,.154,'o'],[-.148,.161,'o'],[.148,.161,'o'],[.155,.154,'o'],[.155,.114,'o'],[.155,.088,'i'],
 [.151,.085,'b'],[.129,0,'b'],[.105,0,'b'],[.081,0,'b'],[.054,0,'b'],[.027,0,'b'],[0,0,'b'],
 [-.027,0,'b'],[-.054,0,'b'],[-.081,0,'b'],[-.105,0,'b'],[-.129,0,'b'],[-.151,.085,'b'],[-.155,.088,'i'],[-.155,.114,'o']];
 for(const [z,size,mode] of profile)for(let j=0;j<sides;j++){
  const a=tau*j/sides,c=Math.cos(a),s=Math.sin(a),r=mode==='b'?prismBoreRadius(a,z,seed):
   mode==='o'?size/((Math.abs(c)**15+Math.abs(s)**15)**(1/15)):size;
  pos.push(r*c,r*s,z);
  const tint=mode==='b'?.80+.20*Math.sin(6*a+z*30)**2:1;
  attributes.push(.92+.08*tint,.975+.025*tint,1);
 }
 for(let i=0;i<profile.length;i++)for(let j=0;j<sides;j++){
  const i1=(i+1)%profile.length,j1=(j+1)%sides,a=i*sides+j,b=i*sides+j1,c=i1*sides+j,d=i1*sides+j1;
  idx.push(a,b,c,b,d,c);
 }
 const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(attributes,3));geo.setIndex(idx);geo.computeVertexNormals();
 const glass=new T.MeshPhysicalMaterial({color:0xf2fbff,roughness:.063,metalness:0,transmission:.97,thickness:.105,ior:1.48,
  attenuationColor:new T.Color(0xd9f5ff),attenuationDistance:.90,clearcoat:.31,clearcoatRoughness:.075,vertexColors:true,
  emissive:0x15384e,emissiveIntensity:.032});
 const artifact=p(g,'One glass shell · actual through hole',geo,glass);
 artifact.castShadow=false;artifact.receiveShadow=false;
 g.userData={glass:true,hole:'z',boreMin:.04,fractalBands:[6,12,24,48],convex:true};
 return g;
}
function prism(g,seed,r,open){
 const wood=m(0x483424,.78),brass=m(0xbd9554,.5,.73),felt=m(0x251832,.91);
 const wave=octaveSine(seed,'prism tray'), grain=octaveSine(seed,'chest grain');
 for(const x of [-.46,.46])box(g,'chest end',wood,x,.24,0,.10,.4,.67);
 for(const z of [-.32,.32]){
  for(const [i,course] of spanCourses(4,.40,grain,.12).entries()){
   const color=new T.Color().setHSL(.067+.009*grain(i),.29,.156+.028*grain(i,1.8));
   box(g,'chest stave '+i,m(color,.79),0,.044+course.center,z,.95,course.length-.007,.084);
  }
 }
 box(g,'padded crystal tray',felt,0,.12,0,.91,.17,.65);
 for(const x of [-.35,.35])for(const z of [-.38,.38])box(g,'bronze strap',brass,x,.23,z,.081,.42,.032);
 const lid=new T.Group();lid.name='hinged lid';g.add(lid);lid.position.set(0,.475,-.34);lid.rotation.x=open?-1.7:0;
 box(lid,'arched lid core',wood,0,0,.34,1,.10,.71);
 const inset=m(0x5b4837,.81);
 box(lid,'inner lid liner',inset,0,-.055,.34,.89,.018,.61);
 for(let i=0;i<3;i++){
  const x=(i-1)*.217, deg=.03*grain(i,2.2);
  const rib=box(lid,'dark lid batten',wood,x,-.068,.34,.028,.018,.52);rib.rotation.y=deg;
 }
 for(const x of [-.35,.35])box(lid,'lid strap',brass,x,.059,.34,.075,.024,.73);
 box(g,'latch escutcheon',brass,0,.32,.38,.14,.14,.048);
 const bronze=m(0xb08761,.45,.75);
 castGyroid(g,'filigree latch face',seed,bronze,[0,.325,.411],[.083,.084,.027],{pitch:3.1,radii:[.81,.82,.70],thickness:.48},10);
 for(const x of [-.30,.30]){
  const ring=loop(g,'hinge barrel',brass,x,.47,-.35,.039,.01);ring.rotation.y=Math.PI/2;
 }

 for(let i=0;i<5;i++){
   const x=(i-2)*.163+wave(i,.8)*.012,y=.217,z=i===2?-.177:wave(i,2.8)*.079,h=.154+wave(i,1.4)*.04;
   const crystal=m(new T.Color().setHSL(.61+i*.017+wave(i)*.02,.64,.58),.26,.2,{emissive:0x1a2368,emissiveIntensity:.5});
   p(g,'prism bed',new T.CylinderGeometry(.065,.07,.026,6),brass,x,y-.003,z);
   skin(g,'seated cut prism '+(i+1),crystal,[[x,y,z,.052,.052],[x,y+h*.67,z,.063,.058],[x+.017*wave(i,1),y+h,z,.009,.008]],seed+i,6);
 } const glass=makePrismArtifact(seed);glass.position.set(0,.315,.101);glass.scale.setScalar(.63);
 glass.rotation.y=-.13;g.add(glass);
}
function masonry(g,name,seed,x,y,z,sx,sy,sz,color){
 const mat=m(color,.89);const r=seeded(seed);
 skin(g,name,mat,[[-.02,0,.01,sx*.84,sz*.87],[-.009,sy*.052,.005,sx*.94,sz*.95],[0,sy*.18,0,sx,sz],
 [.025,sy*.69,0,sx*.97,sz],[.012,sy*.915,0,sx*.91,sz*.93],[0,sy,0,sx*.83,sz*.86]],seed,r()<.5?8:10);
 g.children.at(-1).position.set(x,y,z);return g.children.at(-1);
}
function shrine(g,seed,r){
 const gold=m(0xb18a54,.62,.48),wick=m(0xffb25b,.41,0,{emissive:0xff6825,emissiveIntensity:1.9}),timber=m(0x584030,.82);
 const wave=octaveSine(seed,'shrine courses'), ornament=octaveSine(seed,'shrine ornaments');
 for(const [i,c] of spanCourses(3,.34,wave,.18).entries())masonry(g,'weathered radial step',seed+i,0,c.start,0,2.1-i*.27,c.length+.013,1.7-i*.23,0x414d4e);
 for(const x of [-1.34,1.34]){
  for(const [i,c] of spanCourses(5,2.20,wave,.17,x*.7).entries()){
   const width=.30+wave(i,x)*.017;
   masonry(g,'stacked shrine pier',seed+i*17+(x>0?55:0),x,.34+c.start,-.64,width,c.length+.013,.29,0x596669);
  }
  box(g,'timber eave bracket',timber,x,2.58,-.45,.30,.15,1.37).rotation.x=.20;
  for(let i=0;i<3;i++){
   const z=.20+i*.27+ornament(i,x)*.047,h=.11+.035*ornament(i,x+.42);
   box(g,'offering candle',gold,x,.354+h*.5,z,.071,h,.075);
   p(g,'candle flame',new T.SphereGeometry(.039,10,8),wick,x,.36+h+.031,z).scale.y=1.7;
  }
 }
 const lintel=masonry(g,'engraved lintel',seed+80,0,2.52,-.63,1.71,.39,.32,0x526366);
 lintel.rotation.y=(r()-.5)*.035;
 for(let i=0;i<7;i++)etch(g,gold,(i-3)*.34+ornament(i)*.042,2.73+.028*ornament(i,.8),-.31,i,.071+ornament(i,1.25)*.022);
 masonry(g,'pedestal column',seed+90,0,.32,0,.40,.68,.36,0x5f6c6b);
 masonry(g,'relic basin',seed+92,0,.96,0,.60,.19,.49,0x74817b);
 loop(g,'rim inlay',gold,0,1.12,0,.43,.023).rotation.x=Math.PI/2;
 castGyroid(g,'votive plaque filigree',seed,gold,[0,.67,.347],[.175,.17,.038],{pitch:3.1,thickness:.43,radii:[.85,.85,.73]},11);
}
function final(g,seed,r,active){
 const wave=octaveSine(seed,'final seal etching');
 const brass=m(0xa78e57,.41,.78), mana=m(active?0x70c3c0:0x203b43,.39,.28,{emissive:active?0x32a396:0x123844,emissiveIntensity:active?1.37:.32});
 masonry(g,'dark altar footing',seed,0,0,0,1.51,.33,1.1,0x2f373e);
 masonry(g,'officiating stair',seed+1,0,.27,.04,.70,.25,.61,0x505d64);
 masonry(g,'tall officiating plinth',seed+2,0,.50,0,.60,.62,.48,0x505d64);
 masonry(g,'suspended seal cradle',seed+3,0,1.09,-.06,.41,.65,.37,0x5c6876);
 const shares=spanCourses(5,altarDimensions.spring-.32,octaveSine(seed,'tower pilaster courses'),.13);
 for(const x of [-1.15,1.15]){
  for(const [i,c] of shares.entries())masonry(g,'arch pier',seed+(x>0?171:161)+i,x,.32+c.start,-.15,.287-i*.009,c.length+.009,.29,0x485561);
 }
 actualArch(g,seed,m(0x525e70,.86));
 loop(g,'outer bronze orrery',brass,0,altarDimensions.ringCenter,.1,.77,.042);
 loop(g,'inner empowered seal',mana,0,altarDimensions.ringCenter,.12,.55,.04);
 for(let i=0;i<8;i++){const a=i*tau/8+.05*wave(i);etch(g,brass,.66*Math.cos(a),altarDimensions.ringCenter+.66*Math.sin(a),.16,i,.066+wave(i,1.6)*.016);}
 const core=castGyroid(g,'dimensional seal gyroid',seed,m(active?0x276f83:0x284050,.31,.46,{emissive:active?0x206f77:0x123844,emissiveIntensity:active?.67:.17}),[0,altarDimensions.ringCenter,.112],[.339,.414,.235],{pitch:4.2,thickness:.32,radii:[.85,.96,.78]},17);
 core.rotation.y=r()*Math.PI*.38;
 for(const x of [-.63,.63])masonry(g,'key station',seed+(x<0?91:92),x,.31,.57,.22,.48,.15,0x4b5968);
}
export function makeRelicKit(id,seed=147,options={}){
 if(!relicIds.includes(id))throw new RangeError('unknown relic kit: '+id);
 const g=new T.Group();g.name=id;g.userData={id,seed};const r=seeded(seed);
 if(id==='shrine')shrine(g,seed,r);
 if(id==='stone')stone(g,seed,r);
 if(id==='fang')fang(g,seed,r,options.charged);
 if(id==='prism')prism(g,seed,r,options.open??true);
 if(id==='final')final(g,seed,r,options.active);
 return g;
}
