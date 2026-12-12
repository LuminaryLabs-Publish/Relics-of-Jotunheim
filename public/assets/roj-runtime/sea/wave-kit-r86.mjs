import {T} from '../assets/three.module-C0lSiERE.js';
import {coastRiseGLSL} from './coastal-rise.mjs';
import {coastalShoulderGLSL} from './coastal-shoulder.mjs';
import {createWakeTrail,WAKE_TAPS,BOW_WATERLINE} from './wake-map.mjs';

// R50: a raised, mouth-oriented hydraulic bowl. halfX and halfZ are semiaxes.
// Rotation follows the ship heading sign (yaw about positive Y). CPU and GPU
// share the exact profile and constants; return is added on top of tidal waves.
const profile=Object.freeze({rim:.98,edge:1.31,floor:.37,low:.12,intake:.39,cut:.43});
const clamp=v=>Math.max(0,Math.min(1,v));
const finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
const smoother=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const f4=x=>{const q=x*x;return q*q;};
const useBowl=p=>p?.mode==='bowl'&&finite(p.halfX)>0&&finite(p.halfZ)>0;
const bowlPeak=p=>Math.max(0,finite(p.height,finite(p.lift)))*clamp(finite(p.strength,1));
const drainStrength=p=>clamp(finite(p.drain));
const drainDepth=p=>Math.max(0,finite(p.drainDepth,36));
export function bowlRadiusAt(x,z,p){
 const heading=finite(p?.heading),s=Math.sin(heading),c=Math.cos(heading),dx=x-finite(p?.x),dz=z-finite(p?.z);
 const ux=(c*dx-s*dz)/Math.max(1,finite(p?.halfX,1)),uz=(s*dx+c*dz)/Math.max(1,finite(p?.halfZ,1));
 return Math.sqrt(Math.sqrt(f4(ux)+f4(uz)));
}
export function bowlHeightAt(x,z,p){
 if(!useBowl(p))return 0;
 const r=bowlRadiusAt(x,z,p),shelf=profile.floor+(1-profile.floor)*smoother(profile.low,profile.rim,r);
 const peak=bowlPeak(p);
 return peak*shelf*(1-smoother(profile.rim,profile.edge,r))-
  (profile.cut*peak+drainDepth(p))*drainStrength(p)*(1-smoother(.015,profile.intake,r));
}
const bowlShader=`
 uniform vec4 bowlOrientation; // halfX, halfZ, heading, mode
 uniform float bowlDrainDepth;
 float r4(float x){float v=x*x;return v*v;}
 float r50rad(vec2 local){
  return sqrt(sqrt(r4(local.x)+r4(local.y)));
 }
 vec2 r50local(vec2 delta){
  float c=cos(bowlOrientation.z),s=sin(bowlOrientation.z);
  return vec2(c*delta.x-s*delta.y,s*delta.x+c*delta.y)/max(vec2(1.),bowlOrientation.xy);
 }
 float r50height(float r,float peak,float drain){
  float shelf=${profile.floor}+(1.-${profile.floor})*smoothstep(${profile.low},${profile.rim},r);
  return peak*shelf*(1.-smoothstep(${profile.rim},${profile.edge},r))
   -(${profile.cut}*peak+bowlDrainDepth)*drain*(1.-smoothstep(.015,${profile.intake},r));
 }
 float r50ds(float a,float b,float r){
  float f=clamp((r-a)/(b-a),0.,1.);return 6.*f*(1.-f)/(b-a);
 }
 vec2 r50gradient(vec2 l,float r){
  vec2 normal=l*l*l/(max(1e-6,r*r*r)*max(vec2(1.),bowlOrientation.xy));
  float c=cos(bowlOrientation.z),s=sin(bowlOrientation.z);
  return vec2(c*normal.x+s*normal.y,-s*normal.x+c*normal.y);
 }
 float r50dheight(float r,float peak,float drain){
  float vat=smoothstep(${profile.low},${profile.rim},r),outfall=smoothstep(${profile.rim},${profile.edge},r);
  return peak*((1.-${profile.floor})*r50ds(${profile.low},${profile.rim},r)*(1.-outfall)
    -(${profile.floor}+(1.-${profile.floor})*vat)*r50ds(${profile.rim},${profile.edge},r))
    +(${profile.cut}*peak+bowlDrainDepth)*drain*r50ds(.015,${profile.intake},r);
 }
`;
// The coastal reveal can see beyond the dense 1,500 m patch. Keep its exact
// vertices/indices, share its border with three cheap bands, and let only the
// distant band blend to the same sky the horizon actually reveals.
export const SEA_SKY_GLSL=`
 vec3 seaSkyColor(vec3 q,vec3 light){
  float h=clamp(q.y*2.4,0.,1.);
  vec3 c=mix(vec3(.31,.45,.45),vec3(.034,.089,.15),sqrt(h));float facing=max(0.,dot(light,q));
float strata=.5+.5*sin(q.x*9.+q.z*8.+q.y*25.+sin(q.z*7.));float wisps=.45+.55*sin(q.x*17.-q.z*11.+q.y*63.);
c+=facing*facing*vec3(.25,.19,.115)*(1.-h)+pow(facing,102.)*vec3(.96,.60,.29)+pow(max(0.,strata*wisps),2.5)*.065*(1.-h);
  return c;
 }
`;
export function extendCoastalWater(core){
 const n=128,k=n+1,span=750;
 const src=core.getAttribute('position').array;
 const edge=[];
 for(let i=0;i<n;i++)edge.push(i);
 for(let i=0;i<n;i++)edge.push(i*k+n);
 for(let i=n;i>0;i--)edge.push(n*k+i);
 for(let i=n;i>0;i--)edge.push(i*k);
 const rings=[1050,2200,8800],m=edge.length;
 const pos=new Float32Array(src.length+3*m*rings.length);pos.set(src);
 const baseIndex=core.index.array;
 const index=new Uint16Array(baseIndex.length+6*m*rings.length);index.set(baseIndex);
 let first=src.length/3,indexAt=baseIndex.length,inner=edge;
 for(const radius of rings){
  const outer=[];
  for(const from of edge){
   const to=first++;const scale=radius/span;
   pos[to*3]=src[from*3]*scale;pos[to*3+1]=0;pos[to*3+2]=src[from*3+2]*scale;
   outer.push(to);
  }
  for(let i=0;i<m;i++){
   const j=(i+1)%m;
   index.set([inner[i],inner[j],outer[i],inner[j],outer[j],outer[i]],indexAt);indexAt+=6;
  }
  inner=outer;
 }
 return new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)).setIndex(new T.BufferAttribute(index,1));
}
export function makeWaveKit(){

 const geom=new T.PlaneGeometry(1500,1500,128,128);geom.rotateX(-Math.PI/2);
 const trail=createWakeTrail(),tex=new T.DataTexture(trail.data,WAKE_TAPS,1,T.RGBAFormat,T.FloatType);
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true;
 const res=64,normal=new Uint8Array(res*res*4);
 for(let j=0;j<res;j++)for(let i=0;i<res;i++){
  const a=i/res*Math.PI*2,b=j/res*Math.PI*2,k=4*(j*res+i);
  normal[k]=128+58*Math.sin(3*a+2*b)+27*Math.cos(2*a-3*b);
  normal[k+1]=128+46*Math.cos(2*a-3*b)+31*Math.sin(a+5*b);
  normal[k+2]=128+73*Math.sin(5*a-3*b)*Math.cos(4*a+2*b);normal[k+3]=255;
 }
 const chop=new T.DataTexture(normal,res,res,T.RGBAFormat,T.UnsignedByteType);
 chop.minFilter=chop.magFilter=T.LinearFilter;chop.wrapS=chop.wrapT=T.RepeatWrapping;chop.needsUpdate=true;
 const uniforms={coastalHorizon:{value:0},wakeTrace:{value:tex},chop:{value:chop},bow:{value:new T.Vector4()},poolShape:{value:new T.Vector4()},poolDrain:{value:0},bowlDrainDepth:{value:36},bowlOrientation:{value:new T.Vector4()},intake:{value:new T.Vector4()},intakeHeading:{value:0},coastActivity:{value:0},outerRise:{value:0},time:{value:0},feet:{value:[new T.Vector4(),new T.Vector4()]},feetStrength:{value:new T.Vector2()},feetLift:{value:new T.Vector2()},feetAxis:{value:new T.Vector2(1,0)},sun:{value:new T.Vector3(-.55,.31,-.76).normalize()}};
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
  uniform float time; uniform vec4 poolShape; uniform float poolDrain; varying vec3 w;
  uniform vec4 intake; uniform float intakeHeading; uniform float coastActivity; uniform float outerRise;
  uniform vec4 feet[2]; uniform vec2 feetLift; uniform vec2 feetAxis;
  float contactHeight(vec2 p,vec4 f,float lift){
   vec2 u=p-f.xy;
   if(dot(u,u)>115.*115.)return 0.;
   vec2 q=vec2(dot(u,feetAxis),dot(u,vec2(-feetAxis.y,feetAxis.x)))/max(vec2(1.),f.zw);
   return lift*(1.-smoothstep(.66,1.89,length(q)));
  }
  ${bowlShader}
  ${coastalShoulderGLSL}
  ${coastRiseGLSL}
  float tide(vec2 p){return .68*sin(.064*p.x+.034*p.y+time*.66)+.42*sin(-.028*p.x+.082*p.y-time*.83)+.23*sin(.16*p.x+.104*p.y+time*1.3);}
  float pool(vec2 p){
    if(poolShape.z<=0.)return 0.;
    if(bowlOrientation.w>.5)return r50height(r50rad(r50local(p-poolShape.xy)),poolShape.w,poolDrain);
    float r=length(p-poolShape.xy)/poolShape.z;
    return poolShape.w*(1.-smoothstep(.45,1.03,r))-48.*poolDrain*(1.-smoothstep(.02,.80,r));
   }
   void main(){vec4 q=modelMatrix*vec4(position,1.);q.y+=tide(q.xz)+pool(q.xz);
    if(coastActivity>0.||outerRise>0.){
     vec2 delta=q.xz-intake.xy;float h=cos(intakeHeading),s=sin(intakeHeading);
     vec2 uv=vec2(h*delta.x-s*delta.y,s*delta.x+h*delta.y)/max(vec2(1.),intake.zw);
     float oral=r50rad(uv);
     if(coastActivity>0.)q.y+=coastHeight(oral,poolDrain,coastActivity);
     if(outerRise>0.)q.y+=riseOuterHeight(riseWorldRadius(q.xz),outerRise,oral,intake.z>2.?poolDrain:0.);

    }
    if(feetLift.x+feetLift.y>.0)q.y+=max(contactHeight(q.xz,feet[0],feetLift.x),contactHeight(q.xz,feet[1],feetLift.y));
    w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}
 `,fragmentShader:`
  uniform float time; uniform vec3 sun; varying vec3 w;
  uniform float coastalHorizon;
  ${SEA_SKY_GLSL}
  uniform sampler2D chop; uniform sampler2D wakeTrace; uniform vec4 bow; uniform vec4 poolShape; uniform float poolDrain; uniform vec4 intake; uniform float intakeHeading; uniform float coastActivity; uniform float outerRise;
  ${bowlShader}
  ${coastalShoulderGLSL}
  ${coastRiseGLSL}
  uniform vec4 feet[2];
  uniform vec2 feetStrength; uniform vec2 feetAxis;
  // Compact elliptical contact front, with irregular secondary wash. Rendered
  // in the same water pass, so ordinary depth/occlusion cuts the foam at the boot.
  float bootWash(vec2 p,vec4 foot,float strength,vec2 chopSample){
   vec2 u=p-foot.xy;
   if(dot(u,u)>95.*95.)return 0.;
   vec2 rel=vec2(dot(u,feetAxis),dot(u,vec2(-feetAxis.y,feetAxis.x)))/max(vec2(1.),foot.zw);
   float r=length(rel);
   if(r>1.63)return 0.;
   float theta=atan(rel.y,rel.x+.0001);
   float ripple=r+.051*sin(theta*7.+r*13.-time*.75)+.032*chopSample.x;
   float rim=smoothstep(.82,.98,ripple)*(1.-smoothstep(1.02,1.22,ripple));
   float fans=smoothstep(-.62,.71,sin(theta*9.+r*8.+.41*sin(theta*19.)));
   float wash=smoothstep(.92,1.10,r)*(1.-smoothstep(1.27,1.63,r))*(.25+.75*fans);
   return strength*(.78*rim*(.71+.29*chopSample.y)+.28*wash);
  }
  vec2 field(vec2 p,vec4 b,float age){
   vec2 f=vec2(sin(b.z),cos(b.z)),side=vec2(f.y,-f.x),rel=p-b.xy;
   float d=-dot(rel,f),l=dot(rel,side);
   float lifetime=smoothstep(-.5,7.,d)*(1.-smoothstep(42.+age,93.+age,d))*b.w;
   float edge=abs(l)-.354*max(0.,d)-.36;
   float crest=exp(-abs(edge)*(.82/(1.+.016*max(0.,d))));
   float diverging=.45+.55*sin(edge*1.5+max(d,0.)*.29-time*1.25);
   float nearBow=exp(-abs(d+1.1)*.79-abs(l)*.22)*b.w;
   float lane=exp(-abs(l)/max(1.4,1.2+.041*d))*(1.-smoothstep(19.,60.,d))*smoothstep(8.,23.,d)*lifetime;
   return vec2(crest*diverging*lifetime+nearBow*.44,lane*.59+crest*lifetime*.29+nearBow*.48);
  }
  void main(){vec2 p=w.xz;
  vec2 radial=p-poolShape.xy;float rr=length(radial)/max(1.,poolShape.z);
  bool raisedBowl=bowlOrientation.w>.5;vec2 local=vec2(0.);
  if(raisedBowl){local=r50local(radial);rr=r50rad(local);}
  float cut=poolDrain*.66;
  vec2 move=p-intake.xy;
  float cH=cos(intakeHeading),sH=sin(intakeHeading);
  vec2 iN=abs(vec2(cH*move.x-sH*move.y,sH*move.x+cH*move.y))/max(vec2(1.),intake.zw);
  float oral=pow(pow(iN.x,4.)+pow(iN.y,4.),.25);
  float expose=raisedBowl?.72*smoothstep(.59,.98,poolDrain):.94*poolDrain;
  if(poolShape.z>0.&&expose>.003&&intake.z>2.&&oral<expose*(.98+.02*sin(atan(radial.y,radial.x)*7.+time*1.5)))discard;
  float d=length(cameraPosition.xz-w.xz);
  vec3 n0=texture2D(chop,p*vec2(.031,.027)+vec2(.013,-.018)*time).rgb;
  vec3 n1=texture2D(chop,mat2(.8,.6,-.6,.8)*p*vec2(.054,.061)+vec2(-.019,.009)*time).rgb;
  float broken=smoothstep(.32,.76,n0.b*.64+n1.b*.36);
  vec3 eye=normalize(cameraPosition-w);
  // The base surface reaches its exact fog colour at 740 m. Farther
  // coastal water still runs the authored lift and contact cues below.
  vec3 c=vec3(.33,.48,.49);
  if(coastalHorizon<.5||d<740.){
  float a=.064*p.x+.034*p.y+time*.66,b=-.028*p.x+.082*p.y-time*.83,c0=.16*p.x+.104*p.y+time*1.3;
  float h=.68*sin(a)+.42*sin(b)+.23*sin(c0);
  vec2 slope=vec2(.064,.034)*(.68*cos(a))+vec2(-.028,.082)*(.42*cos(b))+vec2(.16,.104)*(.23*cos(c0));
  slope+=(n0.rg+n1.rg-1.)*.18*(1.-smoothstep(36.,290.,d));
  vec2 k=vec2(0.);
  if(distance(p,bow.xy)<118.){
   k=field(p,bow,0.);
   for(int i=1;i<8;i++){
    vec4 s=texture2D(wakeTrace,vec2((float(i)+.5)/8.,.5));
    if(s.w>.02)k=max(k,field(p,s,float(i))*vec2(.91,.88));
   }
   vec2 across=vec2(cos(bow.z),-sin(bow.z));
   slope+=across*sign(dot(p-bow.xy,across))*.29*k.x;
  }
  float waterwall=0.,fallSheet=0.,inflowSheet=0.;
  if(intake.z>2.&&expose>.003){float fallBank=smoothstep(expose,expose+.02,oral)*(1.-smoothstep(expose+.02,expose+.055,oral));k.y+=.63*fallBank*poolDrain;}
  if(raisedBowl&&(poolShape.w>.01||poolDrain>.01)&&rr<1.32){
   vec2 bgrad=r50gradient(local,rr);
   slope+=bgrad*r50dheight(rr,poolShape.w,poolDrain);
   float liftEnergy=smoothstep(.27,30.,poolShape.w);
   float az=atan(local.y,local.x+.0001);
   float brokenFan=smoothstep(-.53,.82,sin(az*22.+.38*sin(az*13.)+rr*6.)*.68+sin(az*39.-rr*11.)*.32);
   float fanTrans=smoothstep(-.25,.72,sin(az*39.+rr*8.+.33*sin(az*9.)));
   // On the outer face, sheets move out and down; across the well,
   // curling threads cross in the opposite direction into the mouth.
   float fallMotion=.28+.72*smoothstep(-.85,.89,sin(rr*47.-time*3.9+sin(az*17.)*.41));
   float pull=poolDrain*(.48+.52*fanTrans);
   float inwardBands=smoothstep(-.72,.82,sin(rr*36.+time*(2.9+poolDrain*3.5)+sin(az*13.+rr*14.)*.52));
   float intakeBank=(1.-smoothstep(.09,.51,rr))*smoothstep(.015,.075,rr);
   fallSheet=(smoothstep(.98,1.10,rr)*(1.-smoothstep(1.19,1.31,rr)))*liftEnergy;
   inflowSheet=(smoothstep(.10,.24,rr)*(1.-smoothstep(.77,.98,rr)))*max(liftEnergy,poolDrain*.72);
   k.y+=fallSheet*(.12+.43*brokenFan*fallMotion)+inflowSheet*inwardBands*(.04+.24*pull);
   k.y+=intakeBank*inwardBands*pull*.46;
  }else if(!raisedBowl&&poolShape.z>0.&&rr<1.15){
   vec2 rdir=normalize(radial+vec2(.0001));
   float lifted=smoothstep(.46,.69,rr)*(1.-smoothstep(.78,1.03,rr));
   float outlet=smoothstep(cut,cut+.055,rr)*(1.-smoothstep(cut+.065,cut+.19,rr));
   slope+=rdir*(-.51*lifted*poolShape.w/86.+.85*outlet*poolDrain);
   waterwall=lifted*.27+outlet*poolDrain*.48;
   k.y+=waterwall*(.64+.32*sin(55.*rr+time*(2.6+poolDrain*4.7)));
  }
  if(coastActivity>0.&&oral<1.10&&oral>.47){
   float band=coastBand(oral,poolDrain);
   vec2 oriented=vec2(cH*move.x-sH*move.y,sH*move.x+cH*move.y)/max(vec2(1.),intake.zw);
   vec2 radialGradient=oriented*oriented*oriented/(max(.001,oral*oral*oral)*max(vec2(1.),intake.zw));
   slope-=7.5*coastActivity*coastSlope(oral,poolDrain)*vec2(cH*radialGradient.x+sH*radialGradient.y,-sH*radialGradient.x+cH*radialGradient.y);
   float streak=.48+.52*sin(oral*76.+time*5.7+2.4*atan(oriented.y,oriented.x)+1.7*n1.r);
   float filaments=smoothstep(.35,.89,streak)*smoothstep(.29,.79,n0.r*.56+n1.g*.44);
   k.y+=coastActivity*band*(.25+.70*filaments);
  }
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 float f=pow(1.-max(0.,dot(eye,n)),4.);
  float gloss=pow(max(0.,dot(reflect(-sun,n),eye)),45.);
  float ordinaryFoam=smoothstep(.96,1.31,h)*smoothstep(.45,.8,n0.b+n1.b-.27)*.43;
  float foam=clamp(ordinaryFoam+k.y*(.62+.58*broken)+.19*k.x,0.,.82);
  c=mix(vec3(.027,.10,.11),vec3(.24,.41,.40),f)+gloss*vec3(.65,.42,.23)*.7;
  if(raisedBowl)c=mix(c,vec3(.042,.124,.143),inflowSheet*.28);
  c=mix(c,raisedBowl?vec3(.50,.62,.63):vec3(.51,.73,.68),foam);
  c=mix(c,vec3(.33,.48,.49),smoothstep(240.,740.,d));
  }
  // A small amount remains visible through distance fog at the reveal camera,
  // rather than changing the fog curve for ships or for the whole ocean.
  if(outerRise>.001){
   float crestRadius=riseWorldRadius(p);
   float crest=riseOuterBand(crestRadius)*riseWet(oral,intake.z>2.?poolDrain:0.);
   float lightVeins=.55+.45*sin(crestRadius*78.-time*2.0+1.8*n1.r);
   float streaks=smoothstep(.36,.92,lightVeins)*(.38+.62*broken);
   c=mix(c,vec3(.39,.59,.60),outerRise*crest*(.065+.20*streaks)*mix(.95,.60,smoothstep(360.,1500.,d)));
  }
  if(feetStrength.x+feetStrength.y>.001){
   float contact=max(bootWash(p,feet[0],feetStrength.x,n0.rb),bootWash(p,feet[1],feetStrength.y,n1.rb));
   c=mix(c,vec3(.57,.76,.72),contact*mix(.72,.40,smoothstep(390.,1500.,d)));
  }
  if(coastalHorizon>.5){
    float fog=smoothstep(1175.,2650.,d);
    if(fog>0.)c=mix(c,seaSkyColor(-eye,normalize(vec3(-.55,.22,-.76))),fog);
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});const mesh=new T.Mesh(geom,mat);mesh.name='Ocean with boat-space wake and mouth-following water bowl';
 let coastalGeometry;
 return {mesh,setCoastalHorizon(on){
  uniforms.coastalHorizon.value=on?1:0;
  mesh.geometry=on?(coastalGeometry??=extendCoastalWater(geom)):geom;
 },heightAt:bowlHeightAt,clear:()=>{trail.clear();tex.needsUpdate=true;uniforms.bow.value.set(0,0,0,0);},wake:trail.inspect,tick:(t,ship)=>{
  uniforms.time.value=t;
  const o=ship?.pool,bowl=useBowl(o);
  uniforms.poolShape.value.set(finite(o?.x),finite(o?.z),bowl?Math.max(o.halfX,o.halfZ):finite(o?.radius),bowl?bowlPeak(o):finite(o?.lift));uniforms.poolDrain.value=bowl?drainStrength(o):finite(o?.drain);uniforms.bowlDrainDepth.value=bowl?drainDepth(o):0;
  uniforms.bowlOrientation.value.set(bowl?o.halfX:0,bowl?o.halfZ:0,finite(o?.heading),bowl?1:0);
  const i=ship?.intake;uniforms.intake.value.set(i?.x??0,i?.z??0,i?.halfX??0,i?.halfZ??0);uniforms.intakeHeading.value=i?.heading??0;uniforms.coastActivity.value=clamp(finite(ship?.coastActivity));uniforms.outerRise.value=clamp(finite(ship?.outerRise));
  const left=ship.feet?.[0],right=ship.feet?.[1];
  uniforms.feetLift.value.set(finite(left?.lift),finite(right?.lift));
  uniforms.feetStrength.value.set(clamp(finite(left?.strength)),clamp(finite(right?.strength)));
  if(left&&right){
   for(let j=0;j<2;j++){const f=ship.feet[j];uniforms.feet.value[j].set(f.x,f.z,f.width,f.length);}
   const h=finite(ship.feetHeading);uniforms.feetAxis.value.set(Math.cos(h),-Math.sin(h));
  }
  if(trail.update(t,ship))tex.needsUpdate=true;
  uniforms.bow.value.set(ship.x+Math.sin(ship.heading)*BOW_WATERLINE,ship.z+Math.cos(ship.heading)*BOW_WATERLINE,ship.heading,ship.active?Math.max(0,Math.min(1,ship.speed/16)):0);
 }};
}
