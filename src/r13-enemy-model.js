// Semantic modular enemy rigs. Neither poses nor prop meshes own encounter state.
// Facing -Z, root between the feet, dimensions expressed in metres.
import * as T from 'three';
import {fittedEnemyGeometry} from './r14-fitted-mesh.js';
import {BRINE_CRAWLER_ID,createBrineCrawlerSkin} from './r15-brine-crawler.js';
import {rivalVariant,rivalVariantSeed,tailorRivalMaterial} from './r16-rival-variant.js';

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const text=v=>String(v??'').toLowerCase();
const hashed=value=>{let h=2166136261;for(const c of String(value))h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0;};
const random=seed=>{let h=seed>>>0;return()=>{h=(h+0x6d2b79f5)>>>0;let t=Math.imul(h^(h>>>15),h|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};};
const pick=(x,...p)=>p.some(k=>x.includes(k));
const choice=(s,arr)=>arr[hashed(s)%arr.length];
const num=(v,d)=>Number.isFinite(Number(v))&&v!==null?v*1:d;
const DEFAULT_CLOTH={head:['open helm','hood','fur cap','ridge helm'],torso:['leather corslet','mail panels','woven coat','banded cuirass'],shoulder:['fur collar','pauldrons','single leather guard','mantle'],waist:['sash','strapped belt','tabard','split coat'],legs:['wrapped trousers','quilted leggings','plain trousers','shin plates'],feet:['high boots','soft shoes','boots','wrapped feet'],hand:['bracers','gloves','wraps','bare']};
const DEFAULT_STYLE={
 human:['#46606b','#68704c','#b19868'],
 heavy:['#394452','#704442','#ac8a4f'],
 hunter:['#454e36','#826145','#d2b57c'],
 caster:['#42496f','#704776','#a99156'],
 beast:['#654938','#958365','#c7b29a'],
 spirit:['#6e8faa','#536b83','#bcdce7'],
 construct:['#6b665c','#31434f','#d9a65a'],
};
function formFor(recipe,b){
 const raw=text(b.stance),identity=[recipe.family,recipe.morphology,recipe.id].map(text).join(' ');
 // Stance is the anatomy contract. A giant in a bear skull is not a bear.
 if(raw==='quadruped'||pick(raw,'four-leg'))return 'beast';
 if(raw==='spirit')return 'spirit';
 if(raw==='heavy')return 'heavy';
 if(raw==='caster')return 'caster';
 if(pick(identity,'golem','construct','stoneframe','rockskin'))return 'construct';
 if(raw==='biped')return pick(identity,'hunter','scout','raider','skirmisher','archer','stalker')?'hunter':'human';
 const s=[identity,raw,b.head,b.legs].map(text).join(' ');
 if(pick(s,'quadruped','four-leg','wolf','bear','boar','hound','elk','beast','stag','crawler','spider','serpent'))return 'beast';
 if(pick(s,'spirit','wisp','wraith','spectral','ghost','hover','shade'))return 'spirit';
 if(pick(s,'giant','heavy','brute','juggernaut','troll','ogre','hulking','broad'))return 'heavy';
 if(pick(s,'caster','shaman','mage','witch','seer','ritual','priest'))return 'caster';
 if(pick(s,'hunter','scout','crouch','raider','skirmisher','archer','stalker','agile'))return 'hunter';
 return 'human';
}
export function describeR13EnemyModel(recipe={}, {variantSeed}={}){
 const b=recipe.body??{},c=recipe.clothing??{},eq=recipe.equipment??{},id=String(recipe.id??recipe.recipeId??recipe.family??'wanderer'), form=formFor(recipe,b);
 const dice=random(hashed(id+'|'+(recipe.seed??0)));
 const cl=Object.fromEntries(Object.entries(DEFAULT_CLOTH).map(([k,v])=>[k,text(c[k]??choice(id+k,v))]));
 if(form==='caster'&&!c.torso)cl.torso='long ritual robe';
 if(form==='spirit'&&!c.torso)cl.torso='spectral cloak';
 if(form==='construct'&&!c.head)cl.head='crown';
 const [primary,secondary,trim]=DEFAULT_STYLE[form], p=c.palette??recipe.palette??{};
 const height=clamp(num(b.height,num(recipe.height,form==='beast'?1.28:form==='heavy'?2.32:form==='spirit'?2.06:1.84)),.66,4.3);
 const width=clamp(num(b.width,1),.56,1.72);
 const d={id,form,height,width,bulk:clamp(num(b.bulk,form==='heavy'?1.25:form==='hunter'?.86:1),.60,1.78),
  stance:text(b.stance),skin:text(b.skin??'weathered'),head:text(b.head??'angular'),arms:text(b.arms),legs:text(b.legs),clothing:cl,
  equipment:{weapon:text(eq.weapon??(form==='caster'?'staff':form==='heavy'?'axe':form==='beast'?'none':'sword')),offhand:text(eq.offhand??'none')},
  palette:{primary:p.primary??primary,secondary:p.secondary??secondary,trim:p.trim??trim,metal:p.metal??'#697476',leather:p.leather??'#49382d',lining:p.lining??secondary},
  weathering:clamp(num(c.weathering,.34),0,1),edgeWear:clamp(num(c.edgeWear,.23),0,1),
  asym:dice(),shape:dice(),detail:dice(), gearVariation:dice()};
 const seed=rivalVariantSeed(variantSeed);
 if(!seed)return d;
 if(id===BRINE_CRAWLER_ID)return {...d,variantSeed:seed};
 const variant=rivalVariant(d,seed);
 return {...d,...variant.body, variantSeed:seed,variant};

}
function materials(d){
 const ms=[],make=(color,roughness=.8,metalness=0,emissive=false)=>{
  const m=new T.MeshStandardMaterial({color,roughness,metalness,...(emissive?{emissive:color,emissiveIntensity:.48}:null)});
  ms.push(m);return m;
 };
 const s=d.skin;
 const skin=/^#[0-9a-f]{6}$/.test(s)?s:pick(s,'ice','frost','blue')?'#8aafba':pick(s,'dark','soot','ash')?'#775c54':pick(s,'pale','bones','bone','hollow')?'#c2baba':pick(s,'green','moss')?'#79806a':pick(s,'grey','gray','stone','rock')?'#989b91':pick(s,'russet','red','copper')?'#a37457':choice(d.id,['#bc8866','#bf937c','#a37b63','#925e49']);
 const res={disposable:ms,skin:make(skin),cloth:make(d.palette.primary,.76+.20*d.weathering),second:make(d.palette.secondary,.77+.18*d.weathering),lining:make(d.palette.lining),trim:make(d.palette.trim,.63+.17*d.edgeWear),metal:make(d.palette.metal,.30+.30*d.weathering,.39-.11*d.edgeWear),leather:make(d.palette.leather,.81+.13*d.weathering),dark:make('#25272a',.94),bone:make('#d5c4a1'),rune:make(d.form==='spirit'?'#85def2':d.form==='construct'?'#f0c667':'#c4d7c2',.46,0,true),fur:make(choice(d.skin+d.id,['#615244','#a49a89','#786956','#4c4c48']))};
 if(d.variant)for(const [channel,m] of Object.entries(res))if(channel!=='disposable')tailorRivalMaterial(m,channel,d.variant.finish);
 return res;
}
function node(parent,name,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;g.position.set(x,y,z);parent.add(g);return g;
}
function mesh(parent,name,type,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,casts=false){
 const p=new T.Mesh(fittedEnemyGeometry(type,name),mat);
 p.name=name;p.position.set(x,y,z);p.scale.set(sx,sy,sz);p.rotation.set(rx,ry,rz);
 p.castShadow=casts;p.receiveShadow=casts;parent.add(p);return p;
}
function layer(parent,label,mat,y,sx,sy,sz,z=0,type='plate',casts=false){
 return mesh(parent,label,type,mat,0,y,z,sx,sy,sz,0,0,0,casts);
}
function chooseHelmet(head,d,m){
 const h=d.clothing.head;
 if(!h||pick(h,'none','bare','uncovered'))return;
 if(pick(h,'hood','veil','shroud','cowled','cowl','mask')){
  layer(head,'headwear.hood',m.cloth,.084,.158,.171,.146,.026,'sphere',true);
  layer(head,'headwear.eye-panel',m.dark,.072,.117,.064,.045,-.092,'sphere');
  if(pick(h,'mask','veil'))layer(head,'headwear.face-mask',m.second,.023,.092,.075,.046,-.112,'plate');
  return;
 }
 const panels=pick(h,'helm','helmet','iron','war','crest','visor','gild','antler','horn','crown','cap')&&!pick(h,'fur','soft');
 layer(head,'headwear.crown',panels?m.metal:m.fur,.134,.164,.126,.153,.016,panels?'plate':'sphere',true);
 layer(head,'headwear.brow-band',panels?m.trim:m.second,.097,.165,.031,.159,.012,'disc');
 if(pick(h,'visor','closed','mask','face')){
  layer(head,'headwear.visor',m.metal,.040,.11,.110,.050,-.113,'plate');
  for(const side of [-1,1])mesh(head,'headwear.eye-slot','box',m.dark,.045*side,.071,-.162,.067,.012,.013);
 }else if(panels){
  for(const side of [-1,1])mesh(head,'headwear.cheek','plate',m.metal,.129*side,.035,.015,.045,.132,.072,0,0,-side*.18);
 }
 if(pick(h,'antler','horn','crown','crested','crest','ridge','plume')){
  const horns=pick(h,'antler','horn');
  if(horns)for(const side of [-1,1]){
   mesh(head,'headwear.horn','cone',m.bone,side*.161,.20,.02,.060,.19,.047,0,0,-side*.67);
   if(pick(h,'antler'))mesh(head,'headwear.horn-prong','cone',m.bone,side*.220,.257,.032,.032,.12,.03,0,0,side*.58);
  }
  else layer(head,'headwear.crest',m.second,.226,.053,.14,.122,.015,'cone',true);
 }
}
function humanoidArmor(torso,d,m,w){
 const c=d.clothing,t=c.torso,p=c.shoulder,waist=c.waist;
 const plates=pick(t,'plate','cuirass','scale','banded','iron','metal','mail','lamellar','stone','boulder','chain')||d.form==='construct';
 const robes=pick(t,'robe','woven','coat','cloak','shroud','ritual')||d.form==='caster'||d.form==='spirit';
 layer(torso,'torso.inner-tunic',m.cloth,-.106,w*.214,.246,w*.128,.010,'plate',true);
 layer(torso,'torso.chest-shape',d.form==='construct'?m.metal:m.cloth,.108,w*.298,.423,w*.157,.012,'plate',true);
 const chest=layer(torso,'torso.outer-panel',plates?m.metal:m.second,.108,w*.218,.310,w*.053,-w*.119,'plate');
 // Continuous tapered abdomen and belt liner bridge trousers and chest;
 // armor rows sit over this surface instead of being isolated blocks.
 layer(torso,'waist.pelvis-coat',robes?m.lining:m.cloth,-.205,w*.210,.130,w*.102,.008,'plate');
 for(const side of [-1,1]){
  if(plates)mesh(torso,'torso.side-lame.'+side,'plate',m.metal,side*w*.177,-.001,-.062,w*.052,.191,w*.034,0,side*.15,side*-.10);
  else mesh(torso,'torso.side-seam.'+side,'box',m.trim,side*w*.169,-.035,-w*.103,.016,.187,.025,0,side*.09,side*-.13);
 }
 for(let i=0;i<(plates?3:1);i++){
  const y=.005+i*.075;
  mesh(torso,'torso.stitched-panel.'+i,plates?'plate':'box',plates?m.trim:m.leather,0,y,-w*.168,w*(.212-i*.017),plates?.030:.13,plates?.020:.048);
 }
 if(robes){
  mesh(torso,'torso.lined-coat-left','box',m.lining,-.089,.011,-.145,.076,.499,.043,.01,0,-.14);
  mesh(torso,'torso.lined-coat-right','box',m.cloth,.089,.011,-.145,.076,.499,.043,.01,0,.14);
  const cloak=mesh(torso,'torso.back-mantle','plate',m.second,0,-.164,.111,w*.267,.594,w*.106,-.18,0,0,true);
  cloak.name='torso.robe-mantle';
 }
 if(pick(p,'fur','pelt','mantle','feather')){
  for(const side of [-1,1])mesh(torso,'shoulder.collar.'+side,'sphere',m.fur,side*w*.176,.264,.031,w*.213,.121,.160,0,0,side*.22,true);
 }else if(p&&!pick(p,'none','bare')){
  for(const side of (pick(p,'single','right','left','asym')?[d.asym>.5?1:-1]:[-1,1])){
   mesh(torso,'shoulder.guard.'+side,plates?'plate':'sphere',plates?m.metal:m.leather,side*w*.267,.187,.015,w*.136,.109,.139,0,0,side*.11,true);
   mesh(torso,'shoulder.guard-rim.'+side,'plate',m.trim,side*w*.313,.167,-.01,w*.098,.033,.140);
  }
 }
 layer(torso,'waist.bindings',pick(waist,'cloth','sash','wrap')?m.second:m.leather,-.147,w*.234,.076,w*.149,.01,'disc');
 mesh(torso,'waist.clasp','box',m.trim,0,-.147,-w*.151,w*.098,.055,.026);
 if(pick(waist,'robe','tabard','coat','sash','skirt','pelts','fur')||robes){
  for(const side of [-1,1])mesh(torso,'waist.panel.'+side,'plate',side===-1?m.second:m.cloth,side*w*.071,-.316,-w*.115,w*.116,.309,.041,.13,0,side*.08,true);
 }
 if(pick(t,'charm','rune','ritual')||d.form==='caster'||d.form==='construct')
  mesh(torso,'torso.glyph','diamond',m.rune,0,.208,-w*.173,.057,.077,.024);
 return chest;
}
function weapon(parent,tag,d,m,off=false){
 if(!tag||pick(tag,'none','bare','empty','unarmed','claw','bite','fist','natural'))return;
 const metal=m.metal,bone=m.bone,wood=m.leather,trim=m.trim;
 if(pick(tag,'shield','buckler','barrier','guard disc','roundguard')){
  const rectangle=pick(tag,'square','board','gate','rectang','plank'),kite=pick(tag,'kite','long','tower','tall');
  const shield=node(parent,'equipment.shield',0,-.07,-.083);
  mesh(shield,'shield.body',rectangle?'box':kite?'plate':'disc',m.second,0,0,0,rectangle?.34:kite?.193:.177,.080,rectangle?.48:kite?.271:.177,Math.PI/2,0,kite?Math.PI/6:0,true);
  mesh(shield,'shield.rim',rectangle?'box':kite?'plate':'disc',metal,0,0,-.041,rectangle?.31:kite?.171:.162,.029,rectangle?.45:kite?.242:.162,Math.PI/2,0,kite?Math.PI/6:0);
  mesh(shield,'shield.boss','sphere',trim,0,.02,-.079,.070,.070,.028);return;
 }
 const item=node(parent,'equipment.'+tag.replace(/[^a-z0-9]+/g,'-'),0,off?-.012:-.022,-.035);
 const long=pick(tag,'staff','spear','halberd','pike','pole','banner','glaive','harpoon','trident','rod');
 item.rotation.z=off?-.12:.10;
 if(pick(tag,'bow')){
  mesh(item,'weapon.bow-stave','ring',wood,0,-.043,-.096,.233,.407,.065,0,Math.PI/2,0,true);
  mesh(item,'weapon.bow-string','box',bone,0,-.044,.032,.011,.605,.011);return;
 }
 if(pick(tag,'orb','totem','lantern','talisman','focus','charm','relic','book','tome','gong','ward','sigil','cup','bell','disk','bead')){
  mesh(item,'item.housing',pick(tag,'book','tome')?'box':'plate',metal,0,-.048,-.063,.125,.139,.107);
  mesh(item,'item.glowing-face','diamond',m.rune,0,-.036,-.128,.056,.079,.038);return;
 }
 mesh(item,'weapon.grip','tube',wood,0,long?-.16:-.063,0,.045,long?1.02:.24,.043,0,0,0,true);
 if(pick(tag,'mace','maul','hammer','club','cudgel','flail')){
  mesh(item,'weapon.strike-head',pick(tag,'mace','flail')?'diamond':'box',metal,0,long?.35:.128,0,.141,.139,.134,0,0,.044,true);
  if(pick(tag,'mace','flail'))for(const s of [-1,1])mesh(item,'weapon.flange','diamond',trim,.087*s,.13,0,.080,.065,.049);
 }else if(pick(tag,'axe','halberd','glaive','scythe','sickle','pick','rake')){
  mesh(item,'weapon.axe-eye','disc',trim,0,long?.352:.155,0,.069,.073,.060,0,0,0,true);
  mesh(item,'weapon.axe-head','plate',metal,.078,long?.337:.141,0,.141,.193,.044,0,0,-.64,true);
  mesh(item,'weapon.axe-edge','box',trim,.154,long?.339:.143,0,.034,.142,.041,0,0,.20);
 }else if(long){
  mesh(item,'weapon.head','diamond',pick(tag,'staff','banner','rod')?m.rune:metal,0,.365,0,.085,.147,.052,0,0,0,true);
  if(pick(tag,'banner','staff'))mesh(item,'weapon.binding','box',m.second,.074,.225,.026,.135,.238,.025,.16,0,.11);
 }else{
  const blade=pick(tag,'knife','dagger','short')?.191:.36;
  mesh(item,'weapon.crossguard','box',trim,0,.017,0,.168,.038,.05);
  mesh(item,'weapon.blade','box',metal,0,blade*.43,0,.078,blade,.034,0,0,0,true);
  mesh(item,'weapon.blade-point','diamond',trim,0,blade*.94,0,.041,.095,.023);
 }
}
function biped(root,d,m,j){
 const shoulderBuild=.94+d.shape*.15, w=d.width*Math.sqrt(d.bulk)*shoulderBuild, torso=j.torso=node(root,'anatomy.pelvis',0,1.09,0), head=j.head=node(torso,'anatomy.neck',0,.318,-.01);
 // Separate wearables attach to stable landmarks, not the encounter collider.
 humanoidArmor(torso,d,m,w);
 const hollow=pick(d.head,'skull','hollow','mask','serpent');
 const stone=d.form==='construct';
 layer(head,'head.cranium',stone?m.metal:m.skin,.077,.122*(1+d.shape*.17),.137,.110,-.021,stone?'diamond':'sphere',true);
 layer(head,'head.jaw',hollow?m.bone:m.skin,-.002,.086,.053,.078,-.044,'plate');
 layer(head,'head.brow',hollow?m.dark:m.skin,.093,.104,.036,.047,-.093,'plate');
 for(const side of [-1,1]){
  mesh(head,'head.eye.'+side,'sphere',hollow||stone?m.rune:m.dark,side*.048,.075,-.115,.024,.015,.019);
  if(!hollow)mesh(head,'head.ear.'+side,'sphere',m.skin,side*.122,.051,-.014,.027,.039,.027);
 }
 if(pick(d.head,'beard','elder','broad')||d.form==='heavy'&&!hollow)
  layer(head,'head.beard',m.fur,-.026,.103,.114,.082,-.071,'plate');
 if(pick(d.head,'horn','antler')&&!pick(d.clothing.head,'horn','antler'))
  for(const side of [-1,1])mesh(head,'head.horn.'+side,'cone',m.bone,side*.108,.181,.036,.046,.15,.040,0,0,-side*.36,true);
 if(pick(d.head,'serpent','bear','wolf')){
  layer(head,'head.muzzle',pick(d.head,'bear','wolf')?m.bone:m.skin,.020,.099,.058,.076,-.122,'sphere');
  if(pick(d.head,'bear','wolf'))for(const side of [-1,1])mesh(head,'head.tooth.'+side,'cone',m.bone,side*.062,-.029,-.165,.024,.062,.029,0,0,Math.PI);
 }
 chooseHelmet(head,d,m);
 const clothing=d.clothing;
 for(const [i,side] of [-1,1].entries()){
  const tag=side===-1?'left':'right';
  const hip=j.hips[i]=node(root,'anatomy.'+tag+'.hip',side*w*.129,1.04,0);
  const knee=j.knees[i]=node(hip,'anatomy.'+tag+'.knee',0,-.453,0);
  const legWidth=w*(pick(d.legs,'thick','stout','massive','pillar','armored')?.115:pick(d.legs,'thin','lean','swift')?.077:.091);
  mesh(hip,'leg.trouser.'+tag,'tube',pick(clothing.legs,'hide','leather','wraps')?m.leather:m.second,0,-.221,0,legWidth,.473,legWidth*.91,0,0,0,true);
  mesh(knee,'leg.shin.'+tag,'tube',m.leather,0,-.238,.005,legWidth*.75,.477,legWidth*.80,0,0,0,true);
  mesh(knee,'leg.knee-binding.'+tag,'sphere',m.second,0,-.024,-.014,legWidth*.81,.063,legWidth*.65);
  if(pick(clothing.legs,'greaves','plate','wrap','shin','quilt','lacquer')){
   for(let k=0;k<(pick(clothing.legs,'wrap','quilt')?3:1);k++)
    mesh(knee,'leg.greave.'+tag+'.'+k,'box',k%2?m.second:m.metal,0,-.17-k*.081,-.052,legWidth*(1.52-k*.11),k===0?.121:.037,.038);
  }
  const claw=pick(clothing.feet,'claw','talon','wrapped');
  mesh(knee,'foot.'+tag,claw?'diamond':'sphere',claw?m.bone:m.leather,0,-.520,-.066,legWidth*.83,.064,.161,0,0,0,true);
  if(pick(clothing.feet,'high','iron','wrapped'))
   mesh(knee,'foot.cuff.'+tag,'disc',m.trim,0,-.384,0,legWidth*.78,.043,legWidth*.78);
  const arm=j.arms[i]=node(torso,'anatomy.'+tag+'.shoulder',side*w*.281,.171,0);
  const elbow=j.elbows[i]=node(arm,'anatomy.'+tag+'.elbow',0,-.264,0);
  const gauntlet=pick(clothing.hand,'gauntlet','plate','bracer','wrap','talon');
  const armW=w*(pick(d.arms,'long','thin','sinew','wire')?.073:pick(d.arms,'massive','knotted','thick','heavy','pillar')?.106:.087);
  mesh(arm,'arm.sleeve.'+tag,'tube',clothing.torso?m.cloth:m.skin,0,-.134,0,armW,.267,armW*.87,0,0,0,true);
  mesh(elbow,'arm.forearm.'+tag,'tube',gauntlet?m.leather:m.skin,0,-.121,0,armW*.87,.253,armW*.77);
  mesh(elbow,'arm.elbow-binding.'+tag,'sphere',m.cloth,0,.002,0,armW*.83,.052,armW*.78);
  if(gauntlet)mesh(elbow,'arm.bracer.'+tag,'plate',m.metal,0,-.109,-.016,armW*.94,.107,armW*.81);
  const hands=pick(clothing.hand,'none','bare')?m.skin:m.leather;
  mesh(elbow,'arm.hand.'+tag,'sphere',hands,0,-.258,-.012,armW*.78,.082,armW*.75);
  const grip=node(elbow,'anatomy.'+tag+'.grip',0,-.270,-.030);
  j.grips[i]=grip;weapon(grip,i===1?d.equipment.weapon:pick(d.equipment.weapon,'twin','dual','pair')&&d.equipment.offhand==='none'?d.equipment.weapon:d.equipment.offhand,d,m,i!==1);
 }
}
function quadruped(root,d,m,j){
 // Animal proportions establish physically distinct backs, rumps and snouts.
 const bear=pick(d.head+' '+d.stance,'bear','boar'), deer=pick(d.head,'elk','antler','stag'), serpent=pick(d.head,'serpent'), wolf=pick(d.head,'wolf','hound'), w=d.width*(bear?1.24:1), p=d.bulk;
 const spine=j.torso=node(root,'anatomy.spine',0,.78,0);
 layer(spine,'body.front-ribcage',m.fur,.062,w*(bear?.352:wolf?.231:.267),p*(bear?.302:wolf?.225:.274),wolf?.449:.49,-.15,'sphere',true);
 layer(spine,'body.haunches',m.fur,.035,w*(bear?.292:wolf?.192:.238),p*(wolf?.168:.214),.35,.28,'sphere',true);
 const head=j.head=node(spine,'anatomy.neck',0,wolf?.051:0,-.556);
 mesh(head,'body.neck-collar','sphere',m.fur,0,.046,.110,w*(bear?.226:.135),bear?.185:.134,.214,-.36,0,0,true);
 layer(head,'head.skull',m.fur,bear?.116:.156,(bear?.227:wolf?.118:.146)*w,bear?.219:wolf?.142:.157,bear?.237:wolf?.175:.207,-.064,'sphere',true);
 layer(head,'head.tapered-muzzle',bear?m.skin:m.second,bear?.087:.11,(bear?.148:wolf?.075:.104)*w,wolf?.071:.103,serpent?.26:deer?.165:wolf?.161:.189,-.244,'sphere',true);
 layer(head,'head.nose',m.dark,.121,bear?.083:.064,.051,.048,serpent?-.440:-.384,'sphere');
 const eyes=pick(d.skin,'frost','ghost','ice')?m.rune:m.dark;
 for(const side of [-1,1]){
  mesh(head,'head.eye.'+side,'sphere',eyes,side*w*.109,.169,-.218,.028,.025,.025);
  mesh(head,'head.ear.'+side,deer?'cone':bear?'sphere':'cone',m.fur,side*w*.127,bear?.26:wolf?.279:.255,.008,wolf?.048:.070,deer?.264:bear?.070:wolf?.192:.166,.069,0,0,-side*.26,true);
  if(deer){
   mesh(head,'head.antler-stem.'+side,'tube',m.bone,side*w*.136,.342,.037,.034,.31,.042,0,0,-side*.56,true);
   mesh(head,'head.antler-branch.'+side,'cone',m.bone,side*w*.204,.409,.022,.034,.17,.038,.3,0,side*.61);
  }
 }
 const tail=j.tail=node(spine,'anatomy.tail',0,-.015,.497);
 mesh(tail,'body.tail-base','tube',m.fur,0,.047,bear?.071:.167,bear?.087:.062,bear?.18:.36,.070,Math.PI*.43,0,.15,true);
 if(!bear)mesh(tail,'body.tail-tip','cone',m.second,0,.073,.342,.059,.167,.065,Math.PI*.49,0,.06);
 if(!pick(d.clothing.torso,'none','bare','hide','natural','pelt','fur')){
  layer(spine,'clothing.back-blanket',m.cloth,.233,w*.286,.074,.422,-.032,'sphere',true);
  layer(spine,'clothing.harness',m.trim,.126,w*.268,.043,.326,-.083,'disc');
 }
 if(!pick(d.clothing.head,'none','bare','natural'))layer(head,'clothing.head-brow',m.trim,.227,w*.123,.035,.104,-.033,'plate');
 if(!pick(d.equipment.offhand,'none','bite','claw','empty'))weapon(node(spine,'clothing.back-cargo',.18*w,.13,.12),d.equipment.offhand,d,m,true);
 for(const [i,[side,z]] of [[-1,-.38],[1,-.38],[-1,.315],[1,.315]].entries()){
  const thigh=j.hips[i]=node(root,'anatomy.leg.'+i,side*w*.169,.735,z);
  const shin=j.knees[i]=node(thigh,'anatomy.hock.'+i,0,-.343,i<2?0:.036);
  mesh(thigh,'leg.upper.'+i,'tube',m.fur,0,-.161,0,w*(bear?.12:.091),.348,.114,0,0,0,true);
  mesh(shin,'leg.lower.'+i,'tube',m.fur,0,-.153,0,w*(bear?.091:.058),.325,.059);
  mesh(shin,'leg.paw.'+i,deer?'plate':'sphere',deer?m.dark:m.second,0,-.341,-.033,w*.082,.057,deer?.079:.093,0,0,0,true);
  if(!deer)for(const toe of [-1,1])mesh(shin,'leg.toe.'+i+'.'+toe,'sphere',m.second,toe*w*.034,-.343,-.098,.023,.026,.046);
 }
}
function spectral(root,d,m,j){
 const w=d.width,torso=j.torso=node(root,'anatomy.spirit-core',0,.891,0);
 layer(torso,'torso.ritual-shroud',m.cloth,-.12,w*.246,.601,.146,.029,'plate',true);
 const vest=layer(torso,'torso.seam',m.second,.037,w*.183,.369,.087,-.068,'plate');
 vest.rotation.z=(d.asym-.5)*.16;
 j.cloak=node(torso,'anatomy.wake',0,-.207,.018);
 for(const side of [-1,1]){
  mesh(j.cloak,'cloth.trailing-panel.'+side,'plate',m.second,side*w*.106,-.253,.077,w*.111,.619,.088,-.18,0,-side*.14,true);
  mesh(j.cloak,'cloth.floating-edge.'+side,'cone',m.cloth,side*w*.187,-.452,.128,.095,.439,.092,0,0,-side*.32);
 }
 layer(torso,'torso.emissive-clasp',m.rune,.157,.049,.078,.025,-.132,'diamond');
 const head=j.head=node(torso,'anatomy.suspended-skull',0,.346,-.018);
 layer(head,'head.cranium',m.bone,.038,.102,.122,.108,-.023,'sphere');
 layer(head,'head.hollow-face',m.dark,.024,.082,.078,.032,-.110,'plate');
 for(const side of [-1,1])mesh(head,'head.wisp-eye','sphere',m.rune,side*.040,.051,-.141,.021,.016,.016);
 chooseHelmet(head,{...d,clothing:{...d.clothing,head:pick(d.clothing.head,'none')?'hood':d.clothing.head}},m);
 for(const [i,side] of [-1,1].entries()){
  const arm=j.arms[i]=node(torso,'anatomy.float-shoulder.'+side,side*w*.214,.161,0);
  const elbow=j.elbows[i]=node(arm,'anatomy.float-elbow.'+side,0,-.263,0);
  mesh(arm,'cloth.full-sleeve.'+side,'plate',m.second,0,-.132,0,.102,.306,.098,0,0,side*.15,true);
  mesh(elbow,'cloth.tapered-sleeve.'+side,'tube',m.cloth,0,-.109,0,.083,.207,.086);
  mesh(elbow,'hand.spirit.'+side,'diamond',m.rune,0,-.231,-.018,.065,.091,.050);
  j.grips[i]=node(elbow,'anatomy.spirit-grip.'+side,0,-.245,-.043);
  weapon(j.grips[i],i===1?d.equipment.weapon:d.equipment.offhand,d,m,i!==1);
 }
}
const spring=(a,b,k)=>a+(b-a)*k;
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function createR13EnemyModel(recipe={},options={}){
 const d=describeR13EnemyModel(recipe,options),m=materials(d),group=new T.Group();
 group.name='enemy.'+d.id;
 const body=node(group,'anatomy.rig-root');
 const joints={hips:[],knees:[],arms:[],elbows:[],grips:[]};
 if(d.form==='beast')quadruped(body,d,m,joints);
 else if(d.form==='spirit')spectral(body,d,m,joints);
 else biped(body,d,m,joints);
 if(d.variant){
  // Scale sockets, not detached pieces. Helmet/muzzle/eyes move with the
  // skull; sleeves, hands, grips and held equipment with the arm chain.
  const fit=d.variant.parts;
  joints.head.scale.set(...fit.skull);
  if(joints.arms[0])joints.arms[0].scale.y=fit.leftArm;
  if(joints.arms[1])joints.arms[1].scale.y=fit.rightArm;
  for(const joint of joints.hips){joint.scale.x=fit.upperLeg;joint.scale.z=fit.deepLeg;}
  if(joints.tail)joints.tail.scale.z=fit.tail;
  if(joints.cloak)joints.cloak.scale.z=fit.mantle;
 }
 const base=d.form==='beast'?1.21:d.form==='spirit'?1.52:1.75;
 const size=d.height/base;
 body.scale.set(size,size,size);
 let crawler=null;
 if(d.id===BRINE_CRAWLER_ID&&typeof window!=='undefined'){
  const legacy=body.children.slice();
  crawler=createBrineCrawlerSkin(d,()=>{for(const mesh of legacy)mesh.visible=false;group.userData.model={...group.userData.model,art:'r15-brine-pbr'};});
  body.add(crawler.group);
 }
 let t=0,limbClock=0,impact=0,previousPhase='',releaseTime=0;
 function update(o={}){
  const dt=clamp(num(o.dt,1/60),0,.10),t0=t;
  t=Number.isFinite(o.time)?Math.max(0,o.time):t+dt;
  const speed=clamp(Math.abs(num(o.speed,0)),0,10),moving=clamp(speed/2.4,0,1),rate=clamp(num(o.cadence,1.05+moving*.75),.05,3.7);
  // Phase continues through telegraph and recovery, rather than resynchronizing
  // hundreds of enemies every time they enter the same tactical state.
  limbClock+=(Number.isFinite(o.time)&&t<t0?0:dt)*rate*2*Math.PI;
  const walk=limbClock+d.asym*4.2,breathe=Math.sin(t*2.7+d.detail*6.283),phase=text(o.phase??o.state);
  const pct=clamp(num(o.phaseProgress,num(o.progress,0)),0,1),wind=pick(phase,'windup','telegraph'),act=pick(phase,'attack','strike','active','lunge','cast','charge'),recover=pick(phase,'recover','cooldown');
  if(recover&&pick(previousPhase,'windup','telegraph','charge'))releaseTime=.15;
  else releaseTime=Math.max(0,releaseTime-dt);
  // Some encounter modes strike on the transition rather than having a
  // standalone active state. Match that contact edge in presentation too.
  const strain=wind?-ease(pct)*.36:act?1-ease(pct)*.33:recover?Math.max((1-ease(pct))*.38,releaseTime/.15):0;
  previousPhase=phase;
  impact=Math.max(impact*Math.exp(-dt*11),clamp(typeof o.hit==='boolean'?Number(o.hit):num(o.hit,0),0,1));
  const activeMotion=moving*((wind||act)?.50:1),rock=Math.sin(walk)*activeMotion;
  joints.torso.rotation.set((d.form==='hunter'?.125:d.form==='heavy'?.08:0)+rock*.041-strain*.13+impact*.16,Math.sin(walk)*activeMotion*.077+strain*.17,Math.cos(walk)*activeMotion*.031);
  const pelvisY=d.form==='beast'?.78:d.form==='spirit'?.891:1.09;
  joints.torso.position.y=pelvisY+(d.form==='spirit'?.048:(.011+Math.abs(rock)*.020))*breathe;
  joints.head.rotation.x=breathe*.027+strain*.09;
  joints.head.rotation.y=Math.sin(t*.86+d.asym*3)*.10*(1-moving*.75);
  if(joints.tail){joints.tail.rotation.y=Math.sin(walk*.66)*(.19+moving*.25);joints.tail.rotation.x=-strain*.24;}
  if(joints.cloak)joints.cloak.rotation.x=rock*.17+strain*.26;
  for(let i=0;i<joints.hips.length;i++){
   const cycle=walk+((i+(i>1?1:0))%2)*Math.PI;
   const swing=Math.cos(cycle)*activeMotion,knee=Math.max(0,Math.sin(cycle))*activeMotion;
   joints.hips[i].rotation.x=swing*(d.form==='beast'?.40:.44)+(d.form==='hunter'?-.15:0)-strain*.06;
   joints.knees[i].rotation.x=knee*(d.form==='beast'?.47:.60)+(d.form==='hunter'?.16:0);
  }
  for(let i=0;i<joints.arms.length;i++){
   const side=i===0?-1:1,hand=i===1;
   const spread=d.form==='spirit'?.34:d.form==='heavy'?.19:.071;
   const guard=pick(phase,'guard','block');
   const a=hand?strain*(d.form==='caster'?1.39:1.13):strain*.37;
   joints.arms[i].rotation.set(.045-rock*side*.28-a-(guard?.36:0),guard?-.09*side:strain*side*.14,side*-spread+strain*side*-.15);
   joints.elbows[i].rotation.x=-.123-Math.max(0,a)*.27-(guard?.85:0);
  }
  if(joints.grips[1])joints.grips[1].rotation.x=spring(.18,1.08,Math.max(0,strain));
  crawler?.update({walk,moving,strain,breathe,impact,t});
  body.position.y=crawler?.group.userData.brineReady?0:d.form==='spirit'?(.185+Math.sin(t*2.1+d.asym*5)*.045+Math.abs(rock)*.015)*size:Math.abs(rock)*.021*size;
 }
 update({time:0,dt:0});
 group.userData.model={id:d.id,form:d.form,heightMeters:d.height,kit:'r13.enemy-model',...(d.variantSeed?{variantSeed:d.variantSeed}:{}),...(crawler?.group.userData.brineReady?{art:'r15-brine-pbr'}:{})};
 return {group,joints,description:d,update,dispose(){crawler?.dispose();group.removeFromParent();group.clear();for(const x of m.disposable)x.dispose();}};
}
