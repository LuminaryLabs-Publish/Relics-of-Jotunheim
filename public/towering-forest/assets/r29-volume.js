import {paintUniforms,makePaint,wantsPaint} from "./vertical-paint.mjs";import{T as r29THREE}from"./three.module-C0lSiERE.js";
import{f as T,C as z,aU as _,F as ce,M as ae,c as oe,aV as $,aW as le,aX as ie,aY as X,aZ as Y,aq as P,a_ as de,a$ as he,b0 as fe,l as E,z as pe,b1 as ue,_ as Z,V as J,S as me}from"./three.module-C0lSiERE.js";const K=[["Hall sunrise","#f2cd9c","#90a5ac",.02,.73,6.9],["Highland blue hour","#d2dcff","#768ca4",.024,.78,7.8],["Pursuit overcast","#f4e1c6","#879eaa",.024,.61,6.8],["Crossings late sun","#ffd0a0","#99ad9d",.019,.72,7.1],["Coast after squall","#d1eaff","#7f9eae",.021,.68,6.5],["Ridge twilight","#e4bddd","#979cb0",.017,.57,8.6]],Re=[["Finite camera integration","Bound step size, keep an unlit reference preset, accumulate front-to-back."],["Height layering","Separate airborne haze from low cold mist; protect near-surface contrast."],["Warm and cool scattering","Separate sun color from ambient air and keep horizon tint consistent."],["Valley pockets","Introduce world-space drift and layered broad-scale cloud structure."],["Trail readability","Taper extinction close to the camera and cap haze contribution on the near third."],["Moving mist","Move coarse density slowly through fixed landmarks without temporal popping."],["Foliage shadows","Project a world-space canopy sheet along actual sun direction; keep its boundary feathered."],["Occluded shafts","Take additional directional shadow-map samples where the sun camera covers the scene."],["Depth-safe composite","Weight neighboring fog cells by eye depth; suppress light bleeding at solid silhouettes."],["Shipping tier caps","Limit ray length and render scale, maintain a clear fallback and independent quality controls."]];function ge(t=0,n=10,o="balanced"){const i=Math.max(1,Math.min(10,Math.floor(+n||10))),[c,l,d,f,p,r]=K[t]??K[0],a={low:[11,.33,900],balanced:[16,.44,1280],high:[24,.55,1600]};Object.hasOwn(a,o)||(o="balanced");const[s,h,y]=a[o];return Object.freeze({name:c,pass:i,quality:o,key:i>=3?l:"#eeeeee",air:i>=3?d:"#a8b7bd",density:i>=2?f:.012,height:i>=2?r:90,phase:i>=3?p:.35,pocket:i>=4?.47:0,nearClear:i>=5?2.7:.55,drift:i>=6?.16:0,canopy:i>=7?.93:0,realShadows:i>=8,edgeAware:i>=9,steps:s,scale:h,maxWidth:y,distance:i>=10?110:135})}const Q=[{density:.9,height:1.09,extension:2.9,ambient:.25},{density:.87,height:1.06,extension:3,ambient:.26},{density:.83,height:1.04,extension:3.3,ambient:.27},{density:.89,height:1.09,extension:3,ambient:.25},{density:.86,height:1.1,extension:3.2,ambient:.27},{density:.91,height:1.03,extension:3,ambient:.24}];function ve(t=0){return{...Q[t]??Q[0]}}const R=t=>Math.max(0,Math.min(3,Math.floor(Number(t)||0)));function xe(t=0,n=0){const o=R(n),i=ve(t);if(!o)return{...i,edition:0,bankHeight:0,bankWidth:1};const c=[[1.4,2.9],[1.8,3.5],[1.3,2.8],[1.6,2.6],[2.1,3.7],[1.5,2.4]],[l,d]=c[t]??c[0];return{...i,edition:o,density:i.density*(o<3?.98:.93),extension:i.extension+(o>=3?.65:.3),ambient:i.ambient*(o>=3?.89:.98),bankHeight:l,bankWidth:d}}const ye=[{name:"Sky and depth baseline",cloud:1,cloudShadow:0,occlusion:0,contrast:0,follow:!1,steps:15,scale:.41,distance:107,grade:0,skyDrift:0},{name:"Layered cloud forms",cloud:2,cloudShadow:.56,occlusion:0,contrast:.04,follow:!1,steps:16,scale:.42,distance:110,grade:.05,skyDrift:1},{name:"Directional shafts and contact",cloud:3,cloudShadow:.86,occlusion:.15,contrast:.065,follow:!0,steps:18,scale:.43,distance:115,grade:.063,skyDrift:1},{name:"Depth-safe silhouette polish",cloud:4,cloudShadow:.94,occlusion:.12,contrast:.045,follow:!0,steps:19,scale:.46,distance:120,grade:.08,skyDrift:1},{name:"Final bounded render tier",cloud:5,cloudShadow:.92,occlusion:.105,contrast:.04,follow:!0,steps:20,scale:.44,distance:118,grade:.07,skyDrift:1}];function we(t){return Math.max(1,Math.min(5,Math.trunc(Number(t)||5)))}function q(t=5){return ye[we(t)-1]}function be(t,n,o=10){return[Math.round(t/o)*o,Math.round(n/o)*o]}function ke(t="balanced",n=5){const o=q(n);return t==="low"?{steps:9,scale:.28,maxWidth:800,distance:Math.min(104,o.distance),detail:0,contact:0}:t==="high"?{steps:24,scale:.55,maxWidth:1600,distance:o.distance,detail:1,contact:o.occlusion}:{steps:o.steps,scale:o.scale,maxWidth:1280,distance:o.distance,detail:1,contact:o.occlusion}}const ne=`
float r11Hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float r11Noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(r11Hash(i),r11Hash(i+vec2(1,0)),f.x),mix(r11Hash(i+vec2(0,1)),r11Hash(i+1.),f.x),f.y);
}
float r11Cloud(vec2 world,float dayClock,float tier,float cine){
 vec2 p=world*.020+vec2(dayClock*.010,-dayClock*.004);
 if(cine>.5){
  mat2 rot=mat2(.866,.5,-.5,.866);
  vec2 q=rot*p;
  q*=vec2(.89,1.31);
  q+=vec2(r11Noise(p*.22+19.3)-.5,r11Noise(p*.28-9.)-.5)*1.18;
  p=q;
 }
 float macro=r11Noise(p*.36), fold=r11Noise(p*.79+vec2(23.3,9.1));
 float v=.50*r11Noise(p)+.25*r11Noise(p*2.12+10.);
 if(tier>=2.)v+=.14*r11Noise(p*4.4-13.);
 if(tier>=4.)v+=.063*r11Noise(p*9.1+29.7)+.025*r11Noise(p*17.3-7.);
 return smoothstep(cine>.5?.452:.437,cine>.5?.711:.685,v+.15*macro+.076*fold);
}
`,ee=[["#1b4162","#a1b8c3","#ffe3bb","#d1dfed",.58],["#293650","#9a9ec2","#eed8d4","#bac6e2",.43],["#304a67","#a7b6ba","#ffe9c8","#dce3e3",.62],["#254e6f","#c5b6a5","#ffe0a7","#dae3de",.44],["#123749","#8eb0b4","#e3ecf0","#c3d4dc",.54],["#292c5d","#9b94aa","#efcce2","#c0becf",.33]];function We(t,n,o,i,{edition:c=R(globalThis.location?.search?new URLSearchParams(globalThis.location.search).get("lighting"):0)}={}){c=R(c);const l=q(i),[d,f,p,r,a]=ee[o]??ee[0],s=n.position.clone().sub(n.target.position);l.cloud>=2&&(s.y=Math.hypot(s.x,s.z)*a,n.position.copy(s)),t.add(n.target);const h={zenith:{value:new z(d)},horizon:{value:new z(f)},warm:{value:new z(p)},cloud:{value:new z(r)},sunDir:{value:s.clone().normalize()},clock:{value:0},tier:{value:l.cloud},cine:{value:c},clipToEye:{value:new T},eyeWorld:{value:new T}},y=new _({uniforms:h,side:ce,depthWrite:!1,depthTest:!1,toneMapped:!0,vertexShader:"varying vec2 vClip;void main(){vClip=position.xy;gl_Position=vec4(vClip,.99999,1.);}",fragmentShader:`
 varying vec2 vClip;uniform mat4 clipToEye,eyeWorld;uniform vec3 zenith,horizon,warm,cloud,sunDir;uniform float clock,tier,cine;
 ${ne}
 void main(){
  // A background pixel represents a camera ray, never a world-space dome triangle.
  vec3 d=normalize(mat3(eyeWorld)*(clipToEye*vec4(vClip,1.,1.)).xyz);float t=smoothstep(-.025,.79,d.y);
  vec3 base=mix(horizon,zenith,pow(t,.74));float mu=dot(d,sunDir);
  float horizonBand=exp(-max(0.,d.y)*6.4);
  base+=warm*(.090*horizonBand*pow(max(0.,mu),2.3)+.13*pow(max(0.,mu),9.));
  vec2 xy=cameraPosition.xz+d.xz*max(0.,48.-cameraPosition.y)/max(.075,d.y);
  float a=r11Cloud(xy,clock,tier,cine),feather=smoothstep(.035,.17,d.y);
  float high=clamp(.03+.39*r11Noise(xy*.014+vec2(27,7))+.62*r11Noise(xy*.026-6.),0.,1.);
  vec3 shadow=mix(zenith*.48,cloud*.54,high);
  float edge=clamp(a-r11Cloud(xy+sunDir.xz*10.,clock,tier,cine),0.,1.);
  vec3 litCloud=mix(shadow,cloud*1.02,clamp(.20+high*.33+edge*.93,0.,1.));
  if(cine>1.5){
   // Darken thicker cloud bodies, leaving the sun-facing silhouette luminous.
   float body=smoothstep(.30,.89,a);
   litCloud=mix(litCloud,litCloud*vec3(.70,.77,.86),body*.49);
   litCloud+=warm*edge*.17*pow(max(0.,mu),2.);
  }
  litCloud+=warm*edge*pow(max(0.,mu),4.)*(tier>=3.?.66:.3);
  vec3 sky=mix(base,litCloud,a*feather*(tier>=2.?.93:.55));
  float cirrus=smoothstep(.66,.91,r11Noise(xy*.008+41.)*.38+r11Noise(xy*vec2(.014,.029)+13.)*.62);
  if(tier>=4.)sky=mix(sky,cloud*.88,cirrus*.23*feather*(1.-a));
  float sunDisc=smoothstep(.99969,.99994,mu), corona=.48*pow(max(0.,mu),71.)+.094*pow(max(0.,mu),13.);
  if(cine>2.5){
   vec3 cool=vec3(.067,.122,.19);
   sky=mix(sky,sky+cool*.18,t*(1.-a));
   corona*=.76;
  }
  sky+=warm*(sunDisc*3.9+corona)*(1.-a*feather*.85);
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`}),g=new ae(new oe(2,2),y);g.name="R12 • procedural screen sky",g.frustumCulled=!1,g.renderOrder=-1e3,t.add(g);let w=null;return{dome:g,update(b,C){if(b.updateMatrixWorld(),h.clipToEye.value.copy(b.projectionMatrixInverse),h.eyeWorld.value.copy(b.matrixWorld),h.clock.value=l.skyDrift&&Number.isFinite(C)?C:0,l.follow){const[u,k]=be(b.position.x,b.position.z),v=u+":"+k;v!==w&&(n.target.position.set(u,0,k),n.position.copy(n.target.position).add(s),n.target.updateMatrixWorld(),n.updateMatrixWorld(),n.shadow.needsUpdate=!0,w=v)}},stats:()=>({cloudTier:l.cloud,cinematicPass:c,cloudWorldPlane:48,pitch:a,shadowAnchor:w,backgroundTriangles:2})}}const De=`
out vec2 r9Uv;
void main(){r9Uv=uv;gl_Position=vec4(position.xy,0.,1.);}
`,Se=`
in vec2 r9Uv; out vec4 rayColor;
uniform sampler2D sceneDepth, canopySheet;
uniform highp sampler2DShadow solarDepth;
uniform mat4 fromClip,fromEye,solarMatrix;
uniform vec3 eye,sunDir,sunColor,airColor;
uniform float density,heightScale,phaseShape,pockets,motionTime,nearClear,range,canopyAmount,hasShadow;
uniform int samples;
uniform float cloudTier,cloudShadow,skyClock,detail,ambientShare,stableMarch,cine,bankHeight,bankWidth;
${ne}
float h(vec3 p){p=fract(p*.3183099+vec3(.1,.39,.63));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float smoothNoise(vec3 p){
 vec3 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(q),h(q+vec3(1,0,0)),f.x),mix(h(q+vec3(0,1,0)),h(q+vec3(1,1,0)),f.x),f.y),
            mix(mix(h(q+vec3(0,0,1)),h(q+vec3(1,0,1)),f.x),mix(h(q+vec3(0,1,1)),h(q+1.),f.x),f.y),f.z);
}
void main(){
 float d=texture(sceneDepth,r9Uv).r;
 vec4 q=fromClip*vec4(r9Uv*2.-1.,d*2.-1.,1.);
 vec3 endEye=q.xyz/q.w, direction=normalize(mat3(fromEye)*endEye);
 float lengthRay=min(length(endEye),range), stepDistance=lengthRay/float(samples), tau=1.;
 vec3 integral=vec3(0.);
 float cosTheta=dot(sunDir,direction),g=phaseShape;
 float hg=(1.-g*g)/pow(max(.022,1.+g*g-2.*g*cosTheta),1.5);
 float phase=clamp(hg*.23,.12,2.55);
 float dither=.43+.14*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 // Do not reassign the sample phase to a different screen pixel when a fixed
 // world feature moves under the camera in the driving/playback profile.
 float jitter=mix(dither,.5,stableMarch);
 if(cloudTier>0.)phase=clamp(hg*.29+.24*pow(max(0.,cosTheta),12.),.11,3.15);
 for(int i=0;i<24;i++){
  if(i>=samples||tau<.045) break;
  float s=(float(i)+jitter)*stepDistance;
  vec3 p=eye+direction*s;
  float groundLayer=exp(-max(0.,p.y+.7)/heightScale);
  vec3 drift=vec3(motionTime*.12,0.,motionTime*.055);
  float macro=smoothNoise(p*.047+drift);
  float fine=detail>.5?smoothNoise(p*.108-drift*.62):macro;
  float bank=smoothstep(.28,.68,macro*.76+fine*.24);
  float base=density*(.18+.82*groundLayer)*mix(1.,.41+1.32*bank,pockets);
  if(cine>1.5){
   // Continuous drift in world space, not animated screen-space grain.
   // Confine the thicker air to low, gently warped banks and retain the field above.
   float ridgeHeight=bankHeight+(macro-.5)*1.56;
   float band=exp(-abs(p.y-ridgeHeight)/bankWidth);
   float ribbon=smoothstep(.25,.77,macro*.86+fine*.14);
   base*=.79+.55*band*ribbon;
  }
  base*=mix(.29,1.,smoothstep(0.,nearClear,s));
  vec2 probe=p.xz+sunDir.xz*max(0.,4.7-p.y)/max(.24,sunDir.y);
  vec2 uv=probe/192.+.5;
  float border=smoothstep(0.,.065,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  float leaf=texture(canopySheet,clamp(uv,0.,1.)).r;
  float shade=1.-min(.97,leaf*1.28)*border*canopyAmount*(1.-smoothstep(3.5,6.4,p.y));
  if(hasShadow>.5){
   vec4 oc=solarMatrix*vec4(p,1.);
   vec3 sc=oc.xyz/oc.w;
   float margin=min(min(sc.x,sc.y),min(1.-sc.x,1.-sc.y));
   if(margin>0.&&sc.z>0.&&sc.z<1.){
    float sunTest=texture(solarDepth,vec3(sc.xy,sc.z-.0028));
    shade*=mix(1.,.19+.81*sunTest,smoothstep(0.,.11,margin));
   }
  }
  if(cloudShadow>0.){
   vec2 cp=p.xz+sunDir.xz*max(0.,48.-p.y)/max(.085,sunDir.y);
   float lightGap=1.-r11Cloud(cp,skyClock,cloudTier,cine);
   shade*=mix(1.,.07+.93*smoothstep(.13,.80,lightGap),cloudShadow);
  }
  float extinction=1.-exp(-max(0.,base)*stepDistance);
  float soff=cine>2.5?.70:.80;
  float forward=cine>2.5?mix(1.,1.11,smoothstep(.65,.95,cosTheta)*shade):1.;
  integral+=tau*extinction*(airColor*ambientShare+sunColor*(.021+shade*(cloudTier>=4.?soff:.63))*phase*forward);
  tau*=1.-extinction;
 }
 rayColor=vec4(integral,tau);
}
`,ze=`
varying vec2 vUv;
uniform sampler2D image,sceneDepth,volume;
uniform vec2 lowSize;
uniform vec2 cameraPlanes;
uniform float edgeAware,contactAmount,contrast,grade,skyRetention;
uniform vec2 fullTexel;
float linearDepth(float d){
 float n=cameraPlanes.x,f=cameraPlanes.y;
 return n*f/max(.001,f-d*(f-n));
}
${paintUniforms}
void main(){
 vec4 scatter=texture2D(volume,vUv);
 if(edgeAware>.5){
  vec2 cell=vUv*lowSize-.5,base=floor(cell),f=fract(cell);
  float fullDepth=texture2D(sceneDepth,vUv).r;
  float ref=linearDepth(fullDepth),total=0.;vec4 sum=vec4(0.);
  bool isSky=fullDepth>=.999999;
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){
   vec2 p=vec2(float(x),float(y)),uv=(clamp(base+p,vec2(0.),lowSize-1.)+.5)/lowSize;
   float sampleDepth=texture2D(sceneDepth,uv).r;
   float d=linearDepth(sampleDepth);
   bool sameLayer=(sampleDepth>=.999999)==isSky;
   float spatial=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
   float w=sameLayer?spatial*exp(-abs(d-ref)/max(.85,ref*.06)):0.;
   sum+=w*texture2D(volume,uv);total+=w;
  }
  if(total>.0005)scatter=sum/total;
  else scatter=mix(vec4(0.,0.,0.,1.),scatter,isSky?.28:.06);
 }
 vec3 base=texture2D(image,vUv).rgb;
 if(contactAmount>0.){
  float ref=linearDepth(texture2D(sceneDepth,vUv).r),shade=0.;
  if(ref<33.){
   for(int i=0;i<4;i++){
    vec2 axis=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
    float nearDepth=linearDepth(texture2D(sceneDepth,vUv+axis*fullTexel*2.5).r);
    float delta=ref-nearDepth;
    shade+=smoothstep(.075,.40,delta)*(1.-smoothstep(.62,1.54,delta));
   }
   base*=1.-contactAmount*(shade*.25)*(1.-smoothstep(10.,33.,ref));
  }
 }
 vec3 lit=base*scatter.a+scatter.rgb;
 // The sky already has its own aerial tint. Preserve cloud-body chroma rather than double-fogging the background.
 if(skyRetention>0.&&texture2D(sceneDepth,vUv).r>.999999)lit=mix(lit,base,skyRetention);
 float l=dot(lit,vec3(.2126,.7152,.0722));
 lit=mix(vec3(l),lit,1.+contrast);
 lit*=mix(vec3(.967,1.011,1.048),vec3(1.035,1.006,.971),smoothstep(.10,1.2,l))*grade+(1.-grade);
 if(r29Amount>0.)lit=r29paint(lit);
 gl_FragColor=vec4(lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`,Ce="varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",te=(t,n)=>{const o=new me,i=new ae(t,n);return i.frustumCulled=!1,o.add(i),o};function Me(t=[]){const i=new Uint8Array(16384);for(const l of t){const d=(l.x/192+.5)*128,f=(l.z/192+.5)*128,p=(.92+1.16*l.scale)*128/192,r=Math.ceil(p);for(let a=Math.floor(f)-r;a<=Math.ceil(f)+r;a++)for(let s=Math.floor(d)-r;s<=Math.ceil(d)+r;s++){if(s<0||a<0||s>=128||a>=128)continue;const h=Math.hypot(s+.5-d,a+.5-f)/p;if(h<1){const y=Math.min(1,Math.max(0,(1-h)*2.7)),g=a*128+s;i[g]=Math.max(i[g],Math.round(253*y))}}}const c=new pe(i,128,128,ue,ie);return c.magFilter=Z,c.minFilter=Z,c.needsUpdate=!0,c}async function Fe(t,n,o,{pass:i=10,quality:c="balanced",base:l="",r11Pass:d=0,edition:f=R(globalThis.location?.search?new URLSearchParams(globalThis.location.search).get("lighting"):0)}={}){f=R(f);const p=ge(o,i,c),r=d?q(d):null;let a=r?{...p,density:p.density*(r.cloud>=4?1.05:1.12),steps:c==="low"?11:c==="high"?24:r.steps,scale:c==="low"?.33:c==="high"?.55:r.scale,distance:r.distance}:p;const s=d>=5?xe(o,f):null,h=s?ke(c,d):null;s&&(a={...a,...h,density:p.density*s.density,height:p.height*s.height,nearClear:p.nearClear+s.extension});let y=[];try{const D=await fetch(l+"expedition/r8-thicket.json");if(D.ok){const x=await D.json();y=(Object.values(x)[o]??{}).trees??[]}}catch{}const g=Me(y),w=t.getContext(),b=w.getExtension("EXT_color_buffer_float"),C=b?le:ie,u=new $(2,2,{type:C}),k=new X(2,2,Y);k.minFilter=P,k.magFilter=P,u.depthTexture=k;const v=new $(2,2,{type:C,depthBuffer:!1,minFilter:P,magFilter:P}),S=new X(1,1,Y);S.image.data=new Uint32Array([4294967295]),S.compareFunction=de,S.needsUpdate=!0;const e=D=>({value:D}),m={sceneDepth:e(k),canopySheet:e(g),solarDepth:e(S),fromClip:e(new T),fromEye:e(new T),solarMatrix:e(new T),eye:e(new J),sunDir:e(new J),sunColor:e(new z(a.key)),airColor:e(new z(a.air)),density:e(a.density),heightScale:e(a.height),phaseShape:e(a.phase),pockets:e(a.pocket),motionTime:e(0),nearClear:e(a.nearClear),range:e(a.distance),canopyAmount:e(a.canopy),hasShadow:e(0),samples:e(a.steps),cloudTier:e(r?.cloud??0),cloudShadow:e(r?.cloudShadow??0),skyClock:e(0),detail:e(h?.detail??1),ambientShare:e(s?.ambient??(r?.cloud>=4?.29:.39)),stableMarch:e(s?1:0),cine:e(f),bankHeight:e(s?.bankHeight??1.4),bankWidth:e(s?.bankWidth??3)},N=new oe(2,2),j=new he,V=new _({glslVersion:fe,uniforms:m,vertexShader:De,fragmentShader:Se,depthTest:!1,depthWrite:!1,toneMapped:!1}),M=new _({uniforms:{image:e(u.texture),sceneDepth:e(k),volume:e(v.texture),lowSize:e(new E),cameraPlanes:e(new E),edgeAware:e(a.edgeAware?1:0),contactAmount:e(h?.contact??r?.occlusion??0),contrast:e(r?.contrast??0),grade:e(r?.grade??0),skyRetention:e(r?.cloud>=4?.56:0),fullTexel:e(new E)},vertexShader:Ce,fragmentShader:ze,depthTest:!1,depthWrite:!1}),se=te(N,V),re=te(N,M),W=new E,r29=makePaint(t,r29THREE.Vector4,M,J,E,T,wantsPaint());let A=!1,H=!1;return{profile:a,stats:()=>({width:u.width,height:u.height,integralWidth:v.width,integralHeight:v.height,canopyPlants:y.length,shadows:!!m.hasShadow.value,halfFloat:!!b,fallback:A,pass:a.pass,renderPass:d,cinematicPass:f,steps:a.steps,cloudShadows:r?.cloudShadow??0,stableMarch:!!s,detail:h?.detail??1,contact:h?.contact??r?.occlusion??0}),render(D,x,B){if(A){t.render(D,x);return}x.updateMatrixWorld(),t.getDrawingBufferSize(W);const r32ReviewFull=globalThis.location?.search&&new URLSearchParams(location.search).get('review')==='1'&&new URLSearchParams(location.search).get('capture4k')==='1',O=r32ReviewFull?1:Math.min(1,a.maxWidth/W.x),F=Math.max(2,Math.floor(W.x*O)),U=Math.max(2,Math.floor(W.y*O));(u.width!==F||u.height!==U)&&(u.setSize(F,U),v.setSize(Math.max(2,Math.ceil(F*a.scale)),Math.max(2,Math.ceil(U*a.scale))),H=!1);const G=t.getRenderTarget();if(t.setRenderTarget(u),!H&&(H=!0,w.checkFramebufferStatus(w.FRAMEBUFFER)!==w.FRAMEBUFFER_COMPLETE)){A=!0,t.setRenderTarget(G),t.render(D,x);return}t.render(D,x);const I=n.shadow?.map?.depthTexture,L=a.realShadows&&I?.compareFunction!=null;m.hasShadow.value=L?1:0,m.solarDepth.value=L?I:S,L&&m.solarMatrix.value.copy(n.shadow.matrix),m.fromClip.value.copy(x.projectionMatrixInverse),m.fromEye.value.copy(x.matrixWorld),m.eye.value.copy(x.position),m.sunDir.value.copy(n.position).sub(n.target.position).normalize(),m.sunColor.value.set(a.key).multiplyScalar(Math.min(1.55,.75+.2*n.intensity)),m.motionTime.value=B*a.drift,m.skyClock.value=r?.skyDrift?B:0,M.uniforms.fullTexel.value.set(1/F,1/U),M.uniforms.lowSize.value.set(v.width,v.height),M.uniforms.cameraPlanes.value.set(x.near,x.far),t.setRenderTarget(v),t.render(se,j),t.setRenderTarget(G),r29.frame(x,F,U),r29.render(()=>t.render(re,j))},dispose(){r29.dispose?.(),u.dispose(),v.dispose(),g.dispose(),S.dispose(),V.dispose(),M.dispose(),N.dispose()}}}export{Fe as a,Re as b,We as c,we as p};
