const shape=Object.freeze({
 bait:Object.freeze({seconds:.82,seed:38107,low:185,edge:880,rumble:57,level:.14}),
 rise:Object.freeze({seconds:2.12,seed:74411,low:190,edge:720,rumble:42,level:.13}),
 drain:Object.freeze({seconds:1.64,seed:81971,low:210,edge:1450,rumble:72,level:.15})
});
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
export function renderCoastalCue(kind,rate){
 const q=shape[kind];if(!q||!Number.isFinite(rate)||rate<8000||rate>96000)throw new RangeError('Invalid sea sound');
 const out=new Float32Array(Math.ceil(q.seconds*rate));
 const a=1-Math.exp(-2*Math.PI*q.low/rate),b=1-Math.exp(-2*Math.PI*q.edge/rate),c=1-Math.exp(-2*Math.PI*33/rate);
 let seed=q.seed,h=0,l=0,m=0;
 for(let i=1;i<out.length-1;i++){
  const x=i/(out.length-1),t=i/rate;seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const rand=(seed>>>0)/2147483648-1;
  h+=(rand-h)*b;l+=(h-l)*a;m+=(l-m)*c;
  const envelope=kind==='rise'?ease(x/.55)*(1-ease((x-.67)/.33)):ease(x/(kind==='bait'?.12:.20))*(1-ease((x-.33)/.67));
  const slow=.73+.27*Math.sin(2*Math.PI*(2.1*t+.15*t*t));
  const foam=(h-l)*(kind==='drain'?1.55:1.18);
  const body=l*2.9-m*2.5;
  const under=.13*Math.sin(2*Math.PI*(q.rumble*t+(kind==='rise'?3:-7)*t*t))+.055*Math.sin(2*Math.PI*(q.rumble*1.46*t-1.4*t*t));
  out[i]=q.level*envelope*Math.tanh(1.65*(slow*(body+foam)+under));
 }
 return out;
}
export function makeCoastalCues(getContext=()=>globalThis.AudioContext??globalThis.webkitAudioContext){
 let context=null,enabled=false,change=0,buffers=null;
 const seen=new Set(),active=new Set();
 function stop(){
  for(const node of active){try{node.stop();node.disconnect()}catch{}}
  active.clear();
 }
 function reset(){stop();seen.clear();}
 async function setEnabled(value){
  const turn=++change;
  if(!value){enabled=false;stop();return false;}
  try{
   const C=getContext();if(!C)return false;
   context??=new C();
   if(context.state!=='running')await context.resume();
   if(turn!==change)return enabled;
   if(!buffers){
    buffers=new Map();
    // Prepare once after an explicit sound gesture, never during a game tick.
    for(const k of Object.keys(shape)){
     const pcm=renderCoastalCue(k,context.sampleRate);
     const buffer=context.createBuffer(1,pcm.length,context.sampleRate);
     buffer.copyToChannel(pcm,0);buffers.set(k,buffer);
    }
   }
   return enabled=context.state==='running';
  }catch{if(turn===change)enabled=false;return enabled}
 }
 function cue(kind){
  if(!Object.hasOwn(shape,kind)||seen.has(kind))return false;
  seen.add(kind); // muted/missed cues are never replayed late
  if(!enabled||context?.state!=='running'||!buffers?.has(kind))return false;
  try{
   const node=context.createBufferSource();node.buffer=buffers.get(kind);
   node.addEventListener('ended',()=>{active.delete(node);node.disconnect()},{once:true});
   node.connect(context.destination);active.add(node);node.start();return true;
  }catch{return false}
 }
 return {cue,reset,stop,setEnabled,isEnabled:()=>enabled,available:()=>Boolean(getContext())};
}
