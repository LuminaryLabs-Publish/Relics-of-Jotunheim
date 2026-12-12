// Seeded structural boughs, crown pads, and their hanging lianas. Positions are local
// to a tower; the two LODs share this same graph, not separate random silhouettes.
const TAU=Math.PI*2;
function seeded(seed){let h=(seed^0xb3ba114f)>>>0||1;return ()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return (h>>>0)/4294967296;};}
const mix=(a,b,t)=>a+(b-a)*t;
const lerp3=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
export function canopyLayout(tree,frame){
 const rand=seeded(tree.seed), phase=rand()*TAU;
 const boughs=[],vines=[];
 for(let row=0; row<6; row++){
  const count=[3,3,4,4,3,2][row];
  for(let j=0; j<count; j++){
   const t=.205+row*.116+(rand()-.5)*.054, p=frame.center(t);
   const angle=phase+row*2.399963+j*TAU/count+(rand()-.5)*.54,dx=Math.cos(angle),dz=Math.sin(angle);
   const radius=frame.radius(t), y=t*tree.height;
   const reach=tree.height*.145*mix(.68,1.30,rand())*(1-.09*row);
   const foot=[p[0]+dx*radius*.45,y,p[1]+dz*radius*.45];
   const knee=[foot[0]+dx*reach*.40-dz*reach*.10,y+reach*.035,foot[2]+dz*reach*.40+dx*reach*.10];
   const arm=[foot[0]+dx*reach*.77+dz*reach*.07,y+reach*.125,foot[2]+dz*reach*.77-dx*reach*.07];
   const end=[foot[0]+dx*reach,y+reach*mix(.09,.26,rand()),foot[2]+dz*reach];
   const key=boughs.length;
   boughs.push({key,angle,reach,radius:radius*.50,span:[foot,knee,arm,end],seed:rand(),t});
   if(row>4)continue;
   const curtain=rand()>.60, strands=curtain?7:3;
   for(let k=0;k<strands;k++){
    // Place the center of the vine at the exact branch axis so it starts inside the wood.
    const u=.20+((k+rand()*.65)/strands)*.76;
    const attach=lerp3(knee,arm,u);
    const length=Math.min(attach[1]-7,tree.height*mix(.095,.242,rand())*(row<2?.90:1));
    const a=angle+(rand()-.5)*2;
    vines.push({key:boughs.length+':'+k,bough:key,u,attach,length,angle:a,bend:mix(.45,2.6,rand()), phase:rand()*TAU,
     thickness:mix(.082,.171,rand()), leaves:Math.floor(mix(7,13,rand())), tier:curtain&&k%3!==0?1:0, hue:rand()});
   }
  }
 }
 return {boughs,vines};
}
const leafA=[.061,.161,.058],leafB=[.130,.232,.077],leafC=[.184,.258,.093],stem=[.058,.093,.041];
function vinePoint(v,t){
 const [x,y,z]=v.attach, d=v.bend*t;
 // A heavy hanging curve that bends differently on the lower half, not rigid cylinders.
 const lateral=d*(.43+.54*Math.sin(v.phase+t*4.5))+.22*t*Math.sin(v.phase+t*13);
 const forward=d*.38*Math.sin(v.phase*.8+t*7);
 const c=Math.cos(v.angle),s=Math.sin(v.angle);
 return [x+c*forward-s*lateral,y-v.length*t,z+s*forward+c*lateral];
}
// Cross-drapped foliage built around a soft spine with re-entrant ragged edges
// so a crown reads as layered sprays rather than a set of giant pointed planes.
function crownPad(add,tri,p,angle,len,hue){
 const c=Math.cos(angle),s=Math.sin(angle),side=len*(.24+.135*hue);
 const pt=(u,v,y,col)=>add(p[0]+c*(len*u)-s*(side*v),p[1]+len*y,p[2]+s*(len*u)+c*(side*v),col);
 const root=pt(0,0,0,leafA),tip=pt(1,0,-.035,leafA),top=pt(.49,.04,.14,leafB),under=pt(.46,-.08,-.066,leafA);
 const left=[pt(.23,.92,.009,leafA),pt(.40,.49,.036,leafB),pt(.58,1.04,-.014,leafA),pt(.75,.38,.013,leafB)];
 const right=[pt(.19,-.86,-.009,leafA),pt(.38,-.56,.022,leafB),pt(.64,-.91,-.028,leafA),pt(.82,-.32,-.017,leafC)];
 const outline=[root,...left,tip,...right.reverse()];
 for(let i=0;i<outline.length;i++){
   const a=outline[i],b=outline[(i+1)%outline.length];tri.push(a,b,top,b,a,under);
 }
}
export function appendCanopy({layout,detail,add,tri,branch}){
 const spans=detail?6:4,sides=3;
 for(const b of layout.boughs){
  const {span,reach,radius,angle}=b;
  branch(span[0],span[1],radius,radius*.73);
  branch(span[1],span[2],radius*.73,radius*.32);
  branch(span[2],span[3],radius*.32,.045);
  // Uneven overlaid foliage pads follow the structural arms, with both upright
  // and descending shoots. All levels retain the main outline.
  const pads=detail?7:3;
  for(let j=0;j<pads;j++){
   const u=.25+.71*(j+.43)/pads, p=lerp3(span[1],span[3],u);
   const a=angle+(j%2===0?-1:1)*(.43+.75*(.5+.5*Math.sin(j*2.33+b.seed*18)));
   const l=reach*(1-u*.37)*(.21+.19*(.5+.5*Math.sin(j*11.7+b.seed*14)));
   crownPad(add,tri,p,a,l,b.seed);
  }
 }
 const bounds={vines:0,vineTriangles:0,minTip:Infinity,maxLength:0,maxSocketError:0};
 for(const v of layout.vines){
  if(!detail&&v.tier)continue;
  bounds.vines++;bounds.minTip=Math.min(bounds.minTip,v.attach[1]-v.length);bounds.maxLength=Math.max(bounds.maxLength,v.length);
  const b=layout.boughs[v.bough],socket=lerp3(b.span[1],b.span[2],v.u);
  bounds.maxSocketError=Math.max(bounds.maxSocketError,Math.hypot(...socket.map((x,i)=>x-v.attach[i])));
  let last=[];
  for(let j=0;j<=spans;j++){
   const t=j/spans,p=vinePoint(v,t),radius=v.thickness*(1-.85*t),ring=[];
   for(let k=0;k<sides;k++){const a=k*TAU/sides+v.phase;ring.push(add(p[0]+Math.cos(a)*radius,p[1],p[2]+Math.sin(a)*radius,stem,.87+.23*v.hue));}
   if(j>0)for(let k=0;k<sides;k++){const l=(k+1)%sides;tri.push(last[k],last[l],ring[k],last[l],ring[l],ring[k]);bounds.vineTriangles+=2;}
   last=ring;
  }
  if(sides===3){tri.push(...last);bounds.vineTriangles++;}
  else {tri.push(last[0],last[1],last[2],last[0],last[2],last[3]);bounds.vineTriangles+=2;}
  const leaves=detail?Math.ceil(v.leaves*.76):Math.ceil(v.leaves*.22);
  for(let j=0;j<leaves;j++){
   const t=.08+.89*(j+.4)/leaves,p=vinePoint(v,t);
   const a=v.angle+j*2.39996,s=Math.sin(a),c=Math.cos(a),l=mix(.32,1.18,v.hue)*(.62+.38*Math.sin(t*Math.PI));
   const root=add(...p,stem),ridge=add(p[0]+c*l*.60,p[1]-.25*l,p[2]+s*l*.60,leafB);
   const left=add(p[0]+c*l*.51-s*l*.31,p[1]-.45*l,p[2]+s*l*.51+c*l*.31,leafA);
   const right=add(p[0]+c*l*.51+s*l*.31,p[1]-.46*l,p[2]+s*l*.51-c*l*.31,v.hue>.7?leafC:leafB);
   const tip=add(p[0]+c*l*1.25,p[1]-.75*l,p[2]+s*l*1.25,leafA);
   tri.push(root,ridge,left,root,right,ridge,left,ridge,tip,ridge,right,tip,left,right,root,tip,right,left);
   bounds.vineTriangles+=6;
  }
 }
 if(!Number.isFinite(bounds.minTip))bounds.minTip=0;
 return bounds;
}
