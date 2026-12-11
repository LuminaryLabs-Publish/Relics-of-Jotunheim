export const r11RenderPasses=[
 {name:'Sky and depth baseline',cloud:1,cloudShadow:0,occlusion:0,contrast:0,follow:false,steps:15,scale:.41,distance:107,grade:.00,skyDrift:0},
 {name:'Layered cloud forms',cloud:2,cloudShadow:.56,occlusion:.00,contrast:.04,follow:false,steps:16,scale:.42,distance:110,grade:.05,skyDrift:1},
 {name:'Directional shafts and contact',cloud:3,cloudShadow:.86,occlusion:.15,contrast:.065,follow:true,steps:18,scale:.43,distance:115,grade:.063,skyDrift:1},
 {name:'Depth-safe silhouette polish',cloud:4,cloudShadow:.94,occlusion:.12,contrast:.045,follow:true,steps:19,scale:.46,distance:120,grade:.08,skyDrift:1},
 {name:'Final bounded render tier',cloud:5,cloudShadow:.92,occlusion:.105,contrast:.04,follow:true,steps:20,scale:.44,distance:118,grade:.07,skyDrift:1}
];
export function pickR11Pass(value){return Math.max(1,Math.min(5,Math.trunc(Number(value)||5)));}
export function r11RenderProfile(pass=5){return r11RenderPasses[pickR11Pass(pass)-1];}
// These two projections share units and reference the same cloud plane, not screen pixels.
export function projectCloudAt(x,y,z,dx,dy,dz,altitude=48){
 const h=Math.max(0,altitude-y)/Math.max(.085,dy);return [x+h*dx,z+h*dz];
}
export function snappedShadowAnchor(x,z,size=10){return [Math.round(x/size)*size,Math.round(z/size)*size];}

// Cost budgets are explicit, not aliases for the same full-resolution post-process.
// Lower tier preserves the same world lighting but omits contact taps and fine
// aerosol detail. High remains available for visual review and capture.
export function r12VolumeBudget(quality='balanced', pass=5) {
 const p=r11RenderProfile(pass);
 if(quality==='low')return {steps:9,scale:.28,maxWidth:800,distance:Math.min(104,p.distance),detail:0,contact:0};
 if(quality==='high')return {steps:24,scale:.55,maxWidth:1600,distance:p.distance,detail:1,contact:p.occlusion};
 return {steps:p.steps,scale:p.scale,maxWidth:1280,distance:p.distance,detail:1,contact:p.occlusion};
}
