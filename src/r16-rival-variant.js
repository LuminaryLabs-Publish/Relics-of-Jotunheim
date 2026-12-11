// R16 optional seed layer; the source cast and equipment recipes stay canonical.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const mix32=n=>{
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return (n^(n>>>16))>>>0;
};
const hash=text=>{
 let h=2166136261;
 for(const c of String(text))h=Math.imul(h^c.codePointAt(0),16777619);
 return h>>>0;
};
export function rivalVariantSeed(input){
 if(input==null||input===''||typeof input==='boolean')return 0;
 const n=Number(input);
 return Number.isFinite(n)?Math.trunc(n)>>>0:hash(input);
}
const rolls=(identity,seed,name)=>{
 const a=mix32(hash(identity)^seed^hash(name));
 return i=>mix32(a^Math.imul(i+1,0x9e3779b9))/4294967296;
};
export function rivalVariant(description,input){
 const seed=rivalVariantSeed(input);
 if(!seed)return null;
 const d=description,an=rolls(d.id,seed,'anatomy'),fit=rolls(d.id,seed,'socket-fit'),finish=rolls(d.id,seed,'material-finish');
 const asymmetric=an(0)-.5;
 const relax=d.form==='beast'||d.form==='heavy'?.83:1;
 const drift=(r,n,m)=>1+(r(n)-.5)*m*relax;
 const parts={
  skull:[drift(fit,0,.20),drift(fit,1,.16),drift(fit,2,.23)],
  leftArm:drift(fit,3,.17),rightArm:drift(fit,4,.17),
  upperLeg:drift(fit,5,.18),deepLeg:drift(fit,6,.17),
  tail:drift(fit,7,.22),mantle:drift(fit,8,.23)
 };
 const dust=finish(0),wetness=finish(1),curatedWear=finish(2);
 return {seed,body:{
  height:clamp(d.height*drift(an,1,.103),.66,4.3),
  width:clamp(d.width*drift(an,2,.165),.56,1.72),
  bulk:clamp(d.bulk*drift(an,3,.197),.60,1.78),
  asym:clamp(d.asym+asymmetric*.36,0,1)
 },parts,finish:{dust,wetness,edgeWear:curatedWear,hue:(finish(3)-.5)*.036,saturation:(finish(4)-.5)*.12,
  lightness:(finish(5)-.5)*.095},
 };
}
// Only existing channel materials are tailored. Metal stays metal; organic
// and cloth channels remain dielectric, with a small bounded color drift.
export function tailorRivalMaterial(material,channel,f){
 const metallic=channel==='metal';
 const dark=channel==='dark'||channel==='bone'||channel==='rune';
 const response=metallic?.64:dark?.27:1;
 material.color.offsetHSL(f.hue*response,f.saturation*response,f.lightness*response);
 const porous=channel==='cloth'||channel==='second'||channel==='lining'||channel==='leather'||channel==='fur';
 const wear=porous?f.dust*.15-f.wetness*.07:f.dust*.08-f.wetness*.13+(metallic?f.edgeWear*.10:0);
 material.roughness=clamp(material.roughness+wear,.24,.98);
 if(metallic)material.metalness=clamp(material.metalness+(f.edgeWear-.5)*.12,.24,.52);
}
