import * as T from 'three';
import {r11RenderProfile,snappedShadowAnchor} from './r11-render-profile.js';
// Shared by the sky and the volume: shadows sample the exact same procedural cloud sheet.
export const cloudGLSL=`
float r11Hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float r11Noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(r11Hash(i),r11Hash(i+vec2(1,0)),f.x),mix(r11Hash(i+vec2(0,1)),r11Hash(i+1.),f.x),f.y);
}
float r11Cloud(vec2 world,float dayClock,float tier){
 vec2 p=world*.020+vec2(dayClock*.010,-dayClock*.004);
 float macro=r11Noise(p*.36), fold=r11Noise(p*.79+vec2(23.3,9.1));
 float v=.50*r11Noise(p)+.25*r11Noise(p*2.12+10.);
 if(tier>=2.)v+=.14*r11Noise(p*4.4-13.);
 if(tier>=4.)v+=.063*r11Noise(p*9.1+29.7)+.025*r11Noise(p*17.3-7.);
 return smoothstep(.437,.685,v+.15*macro+.076*fold);
}
`;
const recipes=[
 ['#1b4162','#a1b8c3','#ffe3bb','#d1dfed',.58],
 ['#293650','#9a9ec2','#eed8d4','#bac6e2',.43],
 ['#304a67','#a7b6ba','#ffe9c8','#dce3e3',.62],
 ['#254e6f','#c5b6a5','#ffe0a7','#dae3de',.44],
 ['#123749','#8eb0b4','#e3ecf0','#c3d4dc',.54],
 ['#292c5d','#9b94aa','#efcce2','#c0becf',.33]
];
export function createR11Sky(scene,sun,region,pass){
 const profile=r11RenderProfile(pass),[zenith,horizon,warm,cloud,pitch]=recipes[region]??recipes[0];
 const solarOffset=sun.position.clone().sub(sun.target.position);
 if(profile.cloud>=2){solarOffset.y=Math.hypot(solarOffset.x,solarOffset.z)*pitch;sun.position.copy(solarOffset);}
 scene.add(sun.target);
 const u={zenith:{value:new T.Color(zenith)},horizon:{value:new T.Color(horizon)},warm:{value:new T.Color(warm)},cloud:{value:new T.Color(cloud)},
  sunDir:{value:solarOffset.clone().normalize()},clock:{value:0},tier:{value:profile.cloud}};
 const material=new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:true,
  vertexShader:`varying vec3 vDirection;void main(){vDirection=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
 varying vec3 vDirection;uniform vec3 zenith,horizon,warm,cloud,sunDir;uniform float clock,tier;
 ${cloudGLSL}
 void main(){
  vec3 d=normalize(vDirection);float t=smoothstep(-.025,.79,d.y);
  vec3 base=mix(horizon,zenith,pow(t,.74));float mu=dot(d,sunDir);
  float horizonBand=exp(-max(0.,d.y)*6.4);
  base+=warm*(.090*horizonBand*pow(max(0.,mu),2.3)+.13*pow(max(0.,mu),9.));
  vec2 xy=cameraPosition.xz+d.xz*max(0.,48.-cameraPosition.y)/max(.075,d.y);
  float a=r11Cloud(xy,clock,tier),feather=smoothstep(.035,.17,d.y);
  float high=clamp(.03+.39*r11Noise(xy*.014+vec2(27,7))+.62*r11Noise(xy*.026-6.),0.,1.);
  vec3 shadow=mix(zenith*.48,cloud*.54,high);
  float edge=clamp(a-r11Cloud(xy+sunDir.xz*10.,clock,tier),0.,1.);
  vec3 litCloud=mix(shadow,cloud*1.02,clamp(.20+high*.33+edge*.93,0.,1.));
  litCloud+=warm*edge*pow(max(0.,mu),4.)*(tier>=3.?.66:.3);
  vec3 sky=mix(base,litCloud,a*feather*(tier>=2.?.93:.55));
  float cirrus=smoothstep(.66,.91,r11Noise(xy*.008+41.)*.38+r11Noise(xy*vec2(.014,.029)+13.)*.62);
  if(tier>=4.)sky=mix(sky,cloud*.88,cirrus*.23*feather*(1.-a));
  float sunDisc=smoothstep(.99969,.99994,mu), corona=.48*pow(max(0.,mu),71.)+.094*pow(max(0.,mu),13.);
  sky+=warm*(sunDisc*3.9+corona)*(1.-a*feather*.85);
  gl_FragColor=vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const dome=new T.Mesh(new T.SphereGeometry(204,36,18),material);dome.name='R11 • procedural layered sky';dome.frustumCulled=false;dome.renderOrder=-1000;scene.add(dome);
 let current=null;
 return {dome,update(camera,time){
  dome.position.copy(camera.position);u.clock.value=profile.skyDrift?(time%1200):0;
  if(profile.follow){
   const [x,z]=snappedShadowAnchor(camera.position.x,camera.position.z);
   const key=x+':'+z;
   if(key!==current){
    sun.target.position.set(x,0,z);sun.position.copy(sun.target.position).add(solarOffset);
    sun.target.updateMatrixWorld();sun.updateMatrixWorld();sun.shadow.needsUpdate=true;current=key;
   }
  }
 },stats:()=>({cloudTier:profile.cloud,cloudWorldPlane:48,pitch,shadowAnchor:current})};
}
