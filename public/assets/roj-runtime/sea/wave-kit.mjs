import {T} from '../assets/three.module-C0lSiERE.js';
import {createWakeTrail,WAKE_TAPS,BOW_WATERLINE} from './wake-map.mjs';
export function makeWaveKit(){
 const geom=new T.PlaneGeometry(1500,1500,88,88);geom.rotateX(-Math.PI/2);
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
 const uniforms={wakeTrace:{value:tex},chop:{value:chop},bow:{value:new T.Vector4()},poolShape:{value:new T.Vector4()},poolDrain:{value:0},intake:{value:new T.Vector4()},intakeHeading:{value:0},time:{value:0},sun:{value:new T.Vector3(-.55,.31,-.76).normalize()}};
 const mat=new T.ShaderMaterial({uniforms,vertexShader:`
  uniform float time; uniform vec4 poolShape; uniform float poolDrain; varying vec3 w;
  float tide(vec2 p){return .68*sin(.064*p.x+.034*p.y+time*.66)+.42*sin(-.028*p.x+.082*p.y-time*.83)+.23*sin(.16*p.x+.104*p.y+time*1.3);}
  float pool(vec2 p){
    if(poolShape.z<=0.)return 0.;
    float r=length(p-poolShape.xy)/poolShape.z;
    return poolShape.w*(1.-smoothstep(.45,1.03,r))-48.*poolDrain*(1.-smoothstep(.02,.80,r));
   }
   void main(){vec4 q=modelMatrix*vec4(position,1.);q.y+=tide(q.xz)+pool(q.xz);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}
 `,fragmentShader:`
  uniform float time; uniform vec3 sun; varying vec3 w;
  uniform sampler2D chop; uniform sampler2D wakeTrace; uniform vec4 bow; uniform vec4 poolShape; uniform float poolDrain; uniform vec4 intake; uniform float intakeHeading;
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
  float cut=poolDrain*.66;
  vec2 move=p-intake.xy;
  float cH=cos(intakeHeading),sH=sin(intakeHeading);
  vec2 iN=abs(vec2(cH*move.x-sH*move.y,sH*move.x+cH*move.y))/max(vec2(1.),intake.zw);
  float oral=pow(pow(iN.x,4.)+pow(iN.y,4.),.25);
  float expose=.94*poolDrain;
  if(poolShape.z>0.&&poolDrain>.23&&intake.z>2.&&oral<expose*(.98+.02*sin(atan(radial.y,radial.x)*7.+time*1.5)))discard;
  float a=.064*p.x+.034*p.y+time*.66,b=-.028*p.x+.082*p.y-time*.83,c0=.16*p.x+.104*p.y+time*1.3;
  float h=.68*sin(a)+.42*sin(b)+.23*sin(c0);
  vec2 slope=vec2(.064,.034)*(.68*cos(a))+vec2(-.028,.082)*(.42*cos(b))+vec2(.16,.104)*(.23*cos(c0));
  float d=length(cameraPosition.xz-w.xz);
  vec3 n0=texture2D(chop,p*vec2(.031,.027)+vec2(.013,-.018)*time).rgb;
  vec3 n1=texture2D(chop,mat2(.8,.6,-.6,.8)*p*vec2(.054,.061)+vec2(-.019,.009)*time).rgb;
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
  float waterwall=0.;
  if(intake.z>2.&&poolDrain>.13){float fallBank=smoothstep(expose,expose+.02,oral)*(1.-smoothstep(expose+.02,expose+.055,oral));k.y+=.63*fallBank*poolDrain;}
  if(poolShape.z>0.&&rr<1.15){
   vec2 rdir=normalize(radial+vec2(.0001));
   float lifted=smoothstep(.46,.69,rr)*(1.-smoothstep(.78,1.03,rr));
   float outlet=smoothstep(cut,cut+.055,rr)*(1.-smoothstep(cut+.065,cut+.19,rr));
   slope+=rdir*(-.51*lifted*poolShape.w/86.+.85*outlet*poolDrain);
   waterwall=lifted*.27+outlet*poolDrain*.48;
   k.y+=waterwall*(.64+.32*sin(55.*rr+time*(2.6+poolDrain*4.7)));
  }
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 eye=normalize(cameraPosition-w);float f=pow(1.-max(0.,dot(eye,n)),4.);
  float gloss=pow(max(0.,dot(reflect(-sun,n),eye)),45.);
  float ordinaryFoam=smoothstep(.96,1.31,h)*smoothstep(.45,.8,n0.b+n1.b-.27)*.43;
  float broken=smoothstep(.32,.76,n0.b*.64+n1.b*.36);
  float foam=clamp(ordinaryFoam+k.y*(.62+.58*broken)+.19*k.x,0.,.82);
  vec3 c=mix(vec3(.027,.10,.11),vec3(.24,.41,.40),f)+gloss*vec3(.65,.42,.23)*.7;
  c=mix(c,vec3(.51,.73,.68),foam);
  c=mix(c,vec3(.33,.48,.49),smoothstep(240.,740.,d));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});const mesh=new T.Mesh(geom,mat);mesh.name='Ocean with boat-space wake field';
 return {mesh,clear:()=>{trail.clear();tex.needsUpdate=true;uniforms.bow.value.set(0,0,0,0);},wake:trail.inspect,tick:(t,ship)=>{
  uniforms.time.value=t;
  const o=ship.pool;uniforms.poolShape.value.set(o?.x??0,o?.z??0,o?.radius??0,o?.lift??0);uniforms.poolDrain.value=o?.drain??0;const i=ship.intake;uniforms.intake.value.set(i?.x??0,i?.z??0,i?.halfX??0,i?.halfZ??0);uniforms.intakeHeading.value=i?.heading??0;
  if(trail.update(t,ship))tex.needsUpdate=true;
  uniforms.bow.value.set(ship.x+Math.sin(ship.heading)*BOW_WATERLINE,ship.z+Math.cos(ship.heading)*BOW_WATERLINE,ship.heading,ship.active?Math.max(0,Math.min(1,ship.speed/16)):0);
 }};
}
