// Relics settlement factory. Same seed produces the same architecture, residents,
// intent graph, and magic palette without generating anything during play.
const hash=(seed,i)=>{let v=Math.imul(seed^Math.imul(i+1,0x9e3779b1),0x85ebca6b);v^=v>>>13;return (v>>>0)/4294967296;};
export const RELICS=Object.freeze({
 waylight:Object.freeze({name:'Waylight',description:'Cold motes light the way and briefly show the route home.',color:'#9ae0ff',shape:'trail'}),
 hearthseal:Object.freeze({name:'Hearthseal',description:'Embers rise and cast a warm light into nearby shadows.',color:'#ffba74',shape:'ring'}),
 stormglass:Object.freeze({name:'Stormglass',description:'A violet spiral reveals the nearest unclaimed rune.',color:'#d7aeff',shape:'helix'})
});
const patrons=[
 ['skadi','Skadi, the guide',20,1.35,-2.3,'scout','waylight','Find the blue markers when the old road disappears.'],
 ['ivar','Ivar, the smith',52,-3.0,-8.7,'forge','hearthseal','The valley is coldest where the cliff shadows meet.'],
 ['yrsa','Yrsa, the keeper',76,3.6,-7.6,'hearth','stormglass','If the stone is silent, echo before you try to claim it.'],
 ['brand','Brand, the carpenter',35,12.4,-13.9,'warden',null,'The main trail starts between the two houses.']
];
export function createCampPlan(seed=90121){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Camp seed must be a uint32.');
 const sites=[
  {id:'guide-house',kind:'cabin',x:-6.9,z:-6.3,w:4.8,d:3.9,color:'#79563c'},
  {id:'keeper-house',kind:'cabin',x:9.3,z:-2.55,w:4.9,d:4.0,color:'#70684e'},
  {id:'open-workshop',kind:'shelter',x:13.0,z:-13.8,w:4.7,d:4.1,color:'#664c38'},
 ].map((v,i)=>({...v,seed:(seed+i*31)>>>0,rise:1.13+hash(seed,i)*.30,wall:2.31+hash(seed,i+7)*.16}));
 const residents=patrons.map(([id,name,age,x,z,outfit,relic,hint],i)=>({id,name,age,x,z,outfit,relic,hint,seed:(seed+i*941)>>>0,home:sites[Math.min(i,2)].id}));
 const choices=residents.filter(n=>n.relic).map(n=>n.relic);
 const nodes={
  arrival:{text:'Ask a resident how to begin.',edges:residents.map(n=>({event:'talk:'+n.id,to:'talk:'+n.id}))},
  ...Object.fromEntries(residents.map(n=>['talk:'+n.id,{text:n.hint,edges:[
   ...choices.map(id=>({event:'bind:'+id,to:'bound:'+id})),
   {event:'leave',to:'arrival'}
  ]}])),
  ...Object.fromEntries(choices.map(id=>['bound:'+id,{text:RELICS[id].description,edges:[{event:'cast',to:'cast:'+id},{event:'leave',to:'arrival'}]}])),
  ...Object.fromEntries(choices.map(id=>['cast:'+id,{text:'Relic demonstrated. Carry it into the expedition.',edges:[{event:'leave',to:'arrival'}]}]))
 };
 return {schema:'roj.settlement/1',seed,sites,residents,relics:RELICS,decision:{start:'arrival',nodes}};
}
export function campTransition(graph,current,event){
 return graph.nodes[current]?.edges.find(edge=>edge.event===event)?.to??current;
}
