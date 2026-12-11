// Art-directed adult growth and aging, not medical or demographic predictions.
// Fantasy lineages use human-equivalent years over their own adult recipe.
export const AGE_RANGE=Object.freeze([20,90]);
export const DEFAULT_AGE=20;
// age, stature, foot, shin, thigh, lower/upper trunk, head, span,
// body depth, head breadth, jaw maturity, age detail and posture.
const keys=[
 [20,.996,1,1.006,1.004,.997,.989,1.013,.96,.945,1.005,.965,0],
 [28,1,1,1,1,1,1,1,1,1,1,1,0],
 [42,1,1,1,1,1,1,1,.99,1.04,1,1,.09],
 [58,.992,1,1.007,1.005,.992,.99,1,.97,1.027,.998,1,.35],
 [72,.976,1,1.02,1.015,.975,.964,1.015,.93,.95,.99,.98,.66],
 [90,.946,1,1.038,1.025,.945,.934,1.025,.88,.87,.975,.95,1],
];
export function describeAge(age){
 if(!Number.isFinite(age)||age<AGE_RANGE[0]||age>AGE_RANGE[1])throw Error('Age must be a number from '+AGE_RANGE.join(' to ')+' years.');
 let i=0;while(i<keys.length-2&&age>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],u=(age-a[0])/(b[0]-a[0]),t=u*u*(3-2*u);
 const [stature,foot,shin,thigh,lower,upper,head,span,volume,headBreadth,jaw,aging]=a.slice(1).map((x,j)=>x+(b[j+1]-x)*t);
 const stage=age<28?'Young adult':age<58?'Adult':age<72?'Mature adult':'Elder';
 return {age,stage,stature,segments:[foot,shin,thigh,lower,upper,head],span,volume,headBreadth,jaw,aging};
}
