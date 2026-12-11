import {cloudGLSL} from './r11-sky-kit.js';
import {r11RenderProfile,r12VolumeBudget} from './r11-render-profile.js';
import * as T from 'three';
import {atmosphereRecipe,cinematicRoute,cinematicPass} from './r9-atmosphere-kit.js';
const plate=`
out vec2 r9Uv;
void main(){r9Uv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const marcher=`
in vec2 r9Uv; out vec4 rayColor;
uniform sampler2D sceneDepth, canopySheet;
uniform highp sampler2DShadow solarDepth;
uniform mat4 fromClip,fromEye,solarMatrix;
uniform vec3 eye,sunDir,sunColor,airColor;
uniform float density,heightScale,phaseShape,pockets,motionTime,nearClear,range,canopyAmount,hasShadow;
uniform int samples;
uniform float cloudTier,cloudShadow,skyClock,detail,ambientShare,stableMarch,cine,bankHeight,bankWidth;
${cloudGLSL}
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
`;
const combine=`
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
 gl_FragColor=vec4(lit,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const quadVertex='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const makeScene=(geo,material)=>{const scene=new T.Scene(),mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;scene.add(mesh);return scene;};
function canopyTexture(trees=[]){
 const size=128,range=192,out=new Uint8Array(size*size);
 // Author the projected canopy from R8 tree placements. No duplicate collision or geometry.
 for(const p of trees){
  const x=(p.x/range+.5)*size,z=(p.z/range+.5)*size,rad=(.92+1.16*p.scale)*size/range,reach=Math.ceil(rad);
  for(let j=Math.floor(z)-reach;j<=Math.ceil(z)+reach;j++)for(let i=Math.floor(x)-reach;i<=Math.ceil(x)+reach;i++){
   if(i<0||j<0||i>=size||j>=size)continue;
   const r=Math.hypot(i+.5-x,j+.5-z)/rad;
   if(r<1){const w=Math.min(1,Math.max(0,(1-r)*2.7));const id=j*size+i;out[id]=Math.max(out[id],Math.round(253*w));}
  }
 }
 const tex=new T.DataTexture(out,size,size,T.RedFormat,T.UnsignedByteType);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
export async function createExpeditionVolume(renderer,sun,region,{pass=10,quality='balanced',base='',r11Pass=0,edition=cinematicPass(globalThis.location?.search?new URLSearchParams(globalThis.location.search).get('lighting'):0)}={}){
 edition=cinematicPass(edition);
 const legacy=atmosphereRecipe(region,pass,quality),next=r11Pass?r11RenderProfile(r11Pass):null;
 let profile=next?{...legacy,density:legacy.density*(next.cloud>=4?1.05:1.12),steps:quality==='low'?11:quality==='high'?24:next.steps,scale:quality==='low'?.33:quality==='high'?.55:next.scale,distance:next.distance}:legacy;
 const route=r11Pass>=5?cinematicRoute(region,edition):null;
 const budget=route?r12VolumeBudget(quality,r11Pass):null;
 if(route)profile={...profile,...budget,density:legacy.density*route.density,
  height:legacy.height*route.height,nearClear:legacy.nearClear+route.extension};
 let tree=[];
 try{const r=await fetch(base+'expedition/r8-thicket.json');if(r.ok){const data=await r.json();tree=(Object.values(data)[region]??{}).trees??[];}}catch{}
 const tex=canopyTexture(tree),gl=renderer.getContext();
 const extended=gl.getExtension('EXT_color_buffer_float'),type=extended?T.HalfFloatType:T.UnsignedByteType;
 const rt=new T.WebGLRenderTarget(2,2,{type});
 const depth=new T.DepthTexture(2,2,T.UnsignedIntType);depth.minFilter=T.NearestFilter;depth.magFilter=T.NearestFilter;
 rt.depthTexture=depth;
 const volume=new T.WebGLRenderTarget(2,2,{type,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 const fallbackDepth=new T.DepthTexture(1,1,T.UnsignedIntType);fallbackDepth.image.data=new Uint32Array([0xffffffff]);fallbackDepth.compareFunction=T.LessEqualCompare;fallbackDepth.needsUpdate=true;
 const V=value=>({value});
 const u={sceneDepth:V(depth),canopySheet:V(tex),solarDepth:V(fallbackDepth),fromClip:V(new T.Matrix4()),fromEye:V(new T.Matrix4()),
  solarMatrix:V(new T.Matrix4()),eye:V(new T.Vector3()),sunDir:V(new T.Vector3()),sunColor:V(new T.Color(profile.key)),
  airColor:V(new T.Color(profile.air)),density:V(profile.density),heightScale:V(profile.height),phaseShape:V(profile.phase),pockets:V(profile.pocket),
  motionTime:V(0),nearClear:V(profile.nearClear),range:V(profile.distance),canopyAmount:V(profile.canopy),hasShadow:V(0),samples:V(profile.steps),cloudTier:V(next?.cloud??0),cloudShadow:V(next?.cloudShadow??0),skyClock:V(0),detail:V(budget?.detail??1),ambientShare:V(route?.ambient??(next?.cloud>=4?.29:.39)),stableMarch:V(route?1:0),cine:V(edition),bankHeight:V(route?.bankHeight??1.4),bankWidth:V(route?.bankWidth??3)};
 const geo=new T.PlaneGeometry(2,2),cam=new T.Camera();
 const marching=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,vertexShader:plate,fragmentShader:marcher,depthTest:false,depthWrite:false,toneMapped:false});
 const compositing=new T.ShaderMaterial({uniforms:{image:V(rt.texture),sceneDepth:V(depth),volume:V(volume.texture),lowSize:V(new T.Vector2()),
  cameraPlanes:V(new T.Vector2()),edgeAware:V(profile.edgeAware?1:0),contactAmount:V(budget?.contact??next?.occlusion??0),contrast:V(next?.contrast??0),grade:V(next?.grade??0),skyRetention:V(next?.cloud>=4?.56:0),fullTexel:V(new T.Vector2())},vertexShader:quadVertex,fragmentShader:combine,depthTest:false,depthWrite:false});
 const marchScene=makeScene(geo,marching),combineScene=makeScene(geo,compositing),dpr=new T.Vector2();
 let fallback=false,checked=false;
 return {profile,stats:()=>({width:rt.width,height:rt.height,integralWidth:volume.width,integralHeight:volume.height,canopyPlants:tree.length,
  shadows:!!u.hasShadow.value,halfFloat:!!extended,fallback,pass:profile.pass,renderPass:r11Pass,cinematicPass:edition,steps:profile.steps,cloudShadows:next?.cloudShadow??0,stableMarch:!!route,detail:budget?.detail??1,contact:budget?.contact??next?.occlusion??0}),
  render(scene,camera,secs){
   if(fallback){renderer.render(scene,camera);return;}
   camera.updateMatrixWorld();renderer.getDrawingBufferSize(dpr);
   const k=Math.min(1,profile.maxWidth/dpr.x),w=Math.max(2,Math.floor(dpr.x*k)),h=Math.max(2,Math.floor(dpr.y*k));
   if(rt.width!==w||rt.height!==h){rt.setSize(w,h);volume.setSize(Math.max(2,Math.ceil(w*profile.scale)),Math.max(2,Math.ceil(h*profile.scale)));checked=false;}
   const prior=renderer.getRenderTarget();
   renderer.setRenderTarget(rt);
   if(!checked){checked=true;if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
    fallback=true;renderer.setRenderTarget(prior);renderer.render(scene,camera);return;
   }}
   renderer.render(scene,camera);
   const shadow=sun.shadow?.map?.depthTexture;
   const available=profile.realShadows&&shadow?.compareFunction!=null;
   u.hasShadow.value=available?1:0;u.solarDepth.value=available?shadow:fallbackDepth;
   if(available)u.solarMatrix.value.copy(sun.shadow.matrix);
   u.fromClip.value.copy(camera.projectionMatrixInverse);u.fromEye.value.copy(camera.matrixWorld);u.eye.value.copy(camera.position);
   u.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
   u.sunColor.value.set(profile.key).multiplyScalar(Math.min(1.55,.75+.20*sun.intensity));
   u.motionTime.value=secs*profile.drift;u.skyClock.value=next?.skyDrift?secs:0;
   compositing.uniforms.fullTexel.value.set(1/w,1/h);
   compositing.uniforms.lowSize.value.set(volume.width,volume.height);compositing.uniforms.cameraPlanes.value.set(camera.near,camera.far);
   renderer.setRenderTarget(volume);renderer.render(marchScene,cam);
   renderer.setRenderTarget(prior);renderer.render(combineScene,cam);
  },
  dispose(){rt.dispose();volume.dispose();tex.dispose();fallbackDepth.dispose();marching.dispose();compositing.dispose();geo.dispose();}
 };
}
