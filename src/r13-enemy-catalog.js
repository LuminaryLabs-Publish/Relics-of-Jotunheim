// R13 semantics are data-only. Nothing here loads models or controls the player.
// Distances are scene meters, durations seconds, speed meters/second.
const freezeDeep=value=>{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const child of Object.values(value))freezeDeep(child);
  Object.freeze(value);
 }
 return value;
};
const regions=[
 ['hymirs-hall','Hall oathbreakers'],
 ['giant-highlands','Highland colossi'],
 ['pursuit-pass','Pursuit hunters'],
 ['broken-crossings','Crossing revenants'],
 ['serpent-coast','Brine brood'],
 ['escape-ridge','Ridge apparitions']
];
export const enemyRegions=freezeDeep(regions.map(([id,family],index)=>({id,index,family})));
export const tacticModes=Object.freeze(['approach','keep-away','orbit','rush','hold','ambush','bait','burst','support']);
const palettes=[
 ['#473c50','#7b6246','#bd9971','#7e8590','#584132'],
 ['#535949','#837965','#bdac86','#8c8b79','#493627'],
 ['#314249','#6d6456','#af9d83','#85999e','#483b34'],
 ['#493942','#5f4a38','#cf9b5d','#7e838b','#544035'],
 ['#275355','#3a6861','#b0bb8a','#89988f','#4b3d36'],
 ['#3e465a','#626986','#b3c6ce','#8f9eaa','#50475e'],
];
const pigments=['#925b4c','#798861','#556776','#826d97','#9e894c','#8aacaa','#9e7963','#66857c','#616b97'];
// id, proper name, role, mode, semantic action, telegraph, combat tuning, morphology, clothing modules, equipment.
// Tuple tuning: preferred/min/max range, windup/recover, m/s, damage/HP,
// guard/strafe/retreat, burst duration. Authored separately to avoid tier reskins.
const groups=[
 [
 ['hearth-votary','Hearth Votary','advancing duelist','approach','steps inside a parry and answers with a measured chop','lamp sweep',
  [1.34,.44,1.62,.49,1.02,1.52,13,75,.2,.18,.04,.25],[1.76,.96,.96,'biped','human','wrapped','boots'],
  ['wool hood','felt gambeson','quilted collar','rope belt','wrapped trousers','felt boots','wool wraps'],['bearded axe','lantern']],
 ['bench-wall','Bench-Wall Keeper','shield anchor','hold','owns a doorway and exposes its flank when it raises the shield','shield knock',
  [1.10,.24,1.48,.76,1.15,1.04,19,113,.86,.10,.03,.18],[1.92,1.24,1.32,'heavy','human','thick','greaves'],
  ['iron cap','riveted plate','iron pauldrons','bench-board skirt','mail greaves','iron boots','riveted gauntlets'],['club','rectangular shield']],
 ['trench-cup','Trench-Cup Lurer','range bait','bait','offers a step back, then slips in with a short counter','cup lifted',
  [1.66,.58,1.86,.35,1.24,1.70,11,69,.22,.30,.77,.26],[1.58,.83,.78,'biped','mask','slender','boots'],
  ['bone mask','patched tunic','drink sash','tassel belt','cloth leggings','hide shoes','fingerless gloves'],['short blade','bone cup']],
 ['candle-reeve','Candle Reeve','midrange controller','keep-away','paces away from the player and threatens the open lane','three wick flare',
  [3.95,1.68,4.25,.94,1.43,1.60,12,66,.12,.47,.88,.14],[1.72,.75,.68,'caster','mask','slender','wrap'],
  ['wick cowl','linen robe','candle sash','braided girdle','pleated robe','slip shoes','linen wraps'],['ash staff','lantern']],
 ['beam-rat','Beam Rat','close ambusher','ambush','stays low away from the aisle before crossing the last meter quickly','scrapes the wood',
  [1.03,.28,1.34,.28,.93,2.38,10,53,.09,.39,.07,.41],[1.30,.67,.70,'biped','human','slender','spring'],
  ['rat-hide hood','patched leather','single strap','scrap belt','tight leggings','bare paws','finger wraps'],['twin blades','none']],
 ['clapper-runner','Clapper Runner','straight charger','rush','closes the distance with a noisy, poorly turning charge','bell double strike',
  [1.74,.56,2.02,.50,1.48,2.86,20,88,.18,.05,.05,.63],[1.84,1.07,1.12,'biped','horned','long','spring'],
  ['split horned helm','leather lamellar','bell harness','bell apron','studded greaves','spiked boots','leather gauntlets'],['piercing spear','bell']],
 ['mead-wheel','Mead-Wheel Sentry','flanking duelist','orbit','circles the weapon side until it has a lateral opening','heel pivot',
  [1.91,.78,2.16,.59,1.10,1.83,14,81,.38,.89,.16,.27],[1.68,.98,.84,'biped','human','long','boots'],
  ['felt cap','cord vest','round buckles','half kilt','wool leggings','leather boots','wool cuffs'],['hook blade','small round shield']],
 ['feast-cutter','Feast Cutter','two-cut punisher','burst','chains fast close-range strike attempts, then leaves a long breather','crossed blades',
  [1.44,.36,1.79,.24,1.63,2.00,9,62,.11,.53,.12,.71],[1.78,.83,.77,'biped','mask','slender','spring'],
  ['linen veil','dark jerkin','cloth band','split apron','wrapped trousers','leather shoes','long wraps'],['twin sickles','none']],
 ['oath-notary','Oath Notary','rear support','support','keeps behind frontliners and warns repeatedly with a raised stave','wax seal flash',
  [4.50,2.04,4.72,1.05,1.44,1.29,9,80,.26,.19,.76,.11],[1.71,.79,.81,'caster','human','slender','wrap'],
  ['scripture hood','long brocade coat','book sling','seal belt','long robe','soft boots','ink wraps'],['runic staff','book']]
 ],
 [
 ['scree-breaker','Scree Breaker','slow overreach bruiser','approach','gives ground when its sweeping tool has passed its target','shoulder dip',
  [2.18,.62,2.69,.91,1.54,1.17,29,146,.39,.12,.08,.24],[2.46,1.49,1.55,'heavy','human','long','greaves'],
  ['quarried brow guard','stone cuirass','stone pauldrons','wool kilt','riveted greaves','hobnailed boots','stone gloves'],['sledge hammer','none']],
 ['salt-ridge','Salt Ridge Bull','long windup charger','rush','starts well outside the player’s reach and commits in a straight line','horn lowered',
  [2.36,.84,3.03,1.18,1.82,2.27,34,174,.38,.04,.08,.91],[2.69,1.56,1.69,'heavy','horned','thick','greaves'],
  ['auroch horned helm','plank shield coat','hide mantle','iron girdle','heavy kilt','iron boots','leather gauntlets'],['maul','bone shield']],
 ['saddle-minder','Saddle Minder','ridge sentinel','hold','waits in a broad stance and hits when a player steps past the crown','staff planted',
  [2.02,.75,2.46,.95,1.19,1.03,24,132,.71,.23,.04,.19],[2.19,1.27,1.31,'heavy','antler','long','greaves'],
  ['antler crown','quilted wool','tied blanket','leather girdle','wool wraps','frost boots','iron cuffs'],['pole hammer','tall shield']],
 ['needle-ledge','Needle-Ledge Warden','falloff duelist','orbit','takes wide side angles and abandons a poor direct line','pole held sideways',
  [2.47,1.30,2.80,.68,1.27,1.86,17,106,.27,.88,.33,.25],[2.10,.98,.92,'biped','human','long','spring'],
  ['tall knitted cap','long traveling coat','strap mantle','cloth sash','fitted greaves','cleated boots','fingerless gloves'],['long spear','none']],
 ['flint-miller','Flint Miller','counter bruiser','bait','leans out from the hammer to entice a swing, then returns on a long beat','stone rings together',
  [2.14,.85,2.30,.61,1.64,1.51,25,122,.51,.27,.64,.31],[2.35,1.42,1.47,'heavy','mask','thick','greaves'],
  ['flint mask','stone apron','split shoulder pads','rock bag belt','hide leggings','hide boots','stone bracers'],['hammer','flint lantern']],
 ['goat-steps','Goat Steps','short-drop ambusher','ambush','stays under sight lines, then closes far faster than larger giants','hoof scuff',
  [1.38,.31,1.73,.40,1.20,2.73,16,89,.17,.50,.13,.54],[1.57,.78,.79,'biped','horned','slender','spring'],
  ['short goat horn mask','fur vest','strap mantle','hide belt','fur leggings','cloven boots','wrapped gloves'],['ice pick','none']],
 ['quarry-cantor','Quarry Cantor','long-range skirmisher','keep-away','opens space until a slow arc threat spans the slope','shale flakes float',
  [5.10,2.24,5.47,1.29,1.71,1.17,20,111,.24,.31,.82,.12],[2.22,1.01,.98,'caster','mask','long','wrap'],
  ['granite veil','long stone-thread robe','scree mantle','moss rope','heavy robe','stone shoes','granite cuffs'],['flint staff','stone disk']],
 ['avalanche-kin','Avalanche-Kin','close sequence heavyweight','burst','presses in a short sequence of crushing openings with a large recovery window','both fists raised',
  [1.62,.41,2.21,.57,2.07,1.76,20,159,.45,.18,.04,.88],[2.71,1.61,1.72,'heavy','bear','thick','greaves'],
  ['bear skull','boulder plates','draped bear hide','stone apron','fur greaves','claw boots','boulder gauntlets'],['stone clubs','none']],
 ['cairn-herald','Cairn Herald','distant ridge support','support','stands off the front line and threatens an approaching flank at long reach','cairn-rune gleam',
  [5.72,2.59,6.00,1.42,1.85,1.06,14,115,.42,.29,.72,.12],[2.38,1.08,1.08,'caster','antler','long','wrap'],
  ['cairn crown','embroidered wool robe','rune mantle','stone beads','wrapped robe','felt boots','bone cuffs'],['rune staff','stone lantern']]
 ],
 [
 ['snow-track','Snow Track','wide flanker','orbit','stays mobile to gain a line on the player’s side','white feather sway',
  [2.09,.91,2.43,.54,.97,2.42,14,76,.18,.94,.44,.21],[1.70,.89,.81,'biped','human','slender','spring'],
  ['fox fur hood','white hide jerkin','short quiver strap','cloth sash','fur tights','snow boots','wool gloves'],['short spear','none']],
 ['fir-ghost','Fir Ghost','low wolf ambusher','ambush','closes suddenly from brush at knee height','bough shake',
  [1.26,.36,1.65,.36,1.17,3.06,15,62,.09,.55,.16,.55],[1.18,.86,1.03,'quadruped','wolf','forelegs','hindlegs'],
  ['none','grey fur','none','hide strap','fur','claws','talons'],['fangs','none']],
 ['snare-bearer','Snare Bearer','short counter hunter','bait','slides out of range and then probes again rather than committing','hook rotates',
  [1.83,.69,2.10,.40,1.22,2.01,15,80,.23,.49,.70,.29],[1.61,.81,.76,'biped','human','long','spring'],
  ['birch mask','twine jerkin','satchel strap','rope coils','wool leggings','felt boots','rope wraps'],['hook blade','rope coil']],
 ['ice-slinger','Ice Slinger','mobile range hunter','keep-away','moves across the snowy slope, keeping room for a distant throw','ice pellet glint',
  [5.85,2.63,6.29,.76,1.19,2.12,13,58,.07,.66,.91,.14],[1.60,.74,.67,'biped','mask','slender','spring'],
  ['white linen mask','ice-blue hide vest','sling strap','pouch belt','wrapped leggings','hide boots','fingerless gloves'],['bow','ice pouch']],
 ['antler-harrow','Antler Harrow','sideways sprinter','rush','telegraphs with wide antlers and races to reach the compressed approach','ground scrape',
  [2.46,.69,2.82,.70,1.53,3.26,21,96,.21,.12,.16,.68],[1.50,1.04,1.16,'quadruped','antler','forelegs','hindlegs'],
  ['antler brow','brown brindle fur','bone harness','leather strap','hide','hooves','none'],['antlers','none']],
 ['sable-shiver','Sable Shiver','light pursuit duelist','burst','catches exhausted players with quick close cuts and then overcommits','black ribbons unfurl',
  [1.33,.36,1.57,.22,1.31,2.64,8,64,.12,.64,.38,.69],[1.52,.72,.61,'biped','mask','slender','spring'],
  ['black cowl','sable-fur jacket','ragged feathers','red sash','fur tights','split boots','black wraps'],['twin blades','none']],
 ['hound-master','Hound Master','pursuit advance','approach','presses at midrange while leaving gaps to reset stamina','chain slaps leg',
  [1.71,.40,2.21,.57,1.19,2.14,17,95,.34,.27,.11,.38],[1.89,1.07,1.04,'biped','human','long','boots'],
  ['wolf-fur cap','leather long coat','teeth mantle','chain belt','tall wraps','stud boots','finger wraps'],['wood club','chain loop']],
 ['hideblind','Hideblind Sentinel','concealed blocker','hold','holds the contour without chasing, then uses a braced step to close a gap','spear butt sinks in snow',
  [1.84,.60,2.29,.78,1.30,1.18,20,102,.79,.24,.08,.19],[1.79,1.19,1.18,'heavy','mask','thick','greaves'],
  ['hunting veil','snow-smeared hide','shield straps','padded kilt','leather greaves','snow boots','stone cuffs'],['short spear','hide shield']],
 ['high-track-whistle','High-Track Whistle','long-view support','support','holds a wide rear position above the center of the chase','silver whistle',
  [4.97,2.13,5.40,.71,1.34,1.65,10,73,.14,.62,.83,.15],[1.65,.77,.74,'caster','human','slender','wrap'],
  ['grey wool hood','split trail robe','whistle chain','cloth belt','two-tone leggings','snow shoes','cord wraps'],['crooked staff','whistle']]
 ],
 [
 ['bridge-bolt','Bridge Bolt','bridge line keeper','hold','stands just behind its reach at a narrow crossing then lunges','iron boot planted',
  [2.02,.76,2.45,.84,1.15,1.08,21,123,.82,.15,.05,.21],[2.00,1.19,1.23,'heavy','skull','thick','greaves'],
  ['half iron helm','bridge iron coat','rust pauldrons','chain skirt','rust greaves','heavy boots','iron gloves'],['pole spear','tower shield']],
 ['ferry-widow','Ferry Widow','bank ambusher','ambush','approaches from low banks and retreats after the opening','wet knots snap',
  [1.64,.54,1.91,.46,1.38,2.30,18,85,.15,.43,.39,.43],[1.78,.91,.82,'biped','skull','long','wrap'],
  ['wet hood','river-soaked smock','left rope sling','fisher apron','rope wraps','wet shoes','knot gloves'],['boat hook','none']],
 ['rust-lantern','Rust Lantern','evasive apparition','keep-away','follows broad retreat arcs and punishes a direct tunnel chase','rust-red lamp glow',
  [4.72,1.87,5.08,.96,1.57,1.84,19,77,.10,.74,.92,.16],[1.94,.81,.71,'spirit','skull','long','drift'],
  ['torn cowl','frayed cloak','bronze clasp','chain belt','wisp hem','none','rag wraps'],['lantern staff','lantern']],
 ['split-deck','Split-Deck Revenant','side-step raider','orbit','orbits near the open side then cuts inward','splintered shield cants',
  [1.76,.63,2.10,.49,1.11,1.93,16,89,.36,.92,.20,.24],[1.77,1.03,.95,'biped','skull','long','boots'],
  ['broken plank visor','leather deck coat','single board pad','board sash','ripped leggings','sailor boots','cloth wraps'],['short sword','broken shield']],
 ['catch-chain','Catch-Chain Brute','long-line pursuer','approach','walks down retreating players behind a long hit zone','chain drawn taut',
  [2.61,.96,2.98,.84,1.67,1.45,26,126,.47,.22,.09,.24],[2.32,1.38,1.49,'heavy','skull','thick','greaves'],
  ['iron jaw helm','ringmail coat','iron collar','weighted chain','mail greaves','iron boots','chain gloves'],['anchor hammer','chain']],
 ['tide-debt','Tide Debt','bank reversal','bait','steps off the bank line then counters long shifts in position','measuring coin swings',
  [2.34,1.10,2.53,.61,1.20,1.77,14,91,.30,.59,.84,.36],[1.82,.95,.86,'biped','mask','long','boots'],
  ['coin mask','blue deck jacket','purse lanyard','toll belt','sail leggings','river shoes','soft gloves'],['curved blade','coin chain']],
 ['keel-splitter','Keel Splitter','committed heavy charge','rush','winds up slowly before charging, rewarding a late side step','axe drawn across deck',
  [2.25,.72,2.76,.81,1.68,2.85,27,133,.36,.06,.05,.78],[2.37,1.42,1.45,'heavy','skull','thick','greaves'],
  ['keel brow','tar-black leather','plank mantle','spiked girdle','raw boots','iron boots','pitch gauntlets'],['long axe','none']],
 ['wren-pile','Wren Pile','brittle strike chain','burst','moves fast while its guard is open and makes several small cuts','ribs rattle',
  [1.24,.27,1.53,.26,1.23,2.39,9,56,.08,.58,.20,.66],[1.29,.67,.62,'biped','skull','slender','spring'],
  ['bird bone crest','bone-rib harness','twig collar','rope skein','linen strips','bone shoes','twig wraps'],['long knife','none']],
 ['old-tolls','Old Tolls','rear chokepoint support','support','operates behind the bridge line and favors long windups over chasing','bell rings at shoulder',
  [5.00,2.04,5.73,1.17,1.68,1.19,15,97,.40,.31,.70,.13],[2.07,1.02,1.05,'caster','skull','long','wrap'],
  ['bell-bronze hood','brocade toll coat','bell mantle','chain spool belt','toll kilt','soft boots','bell cuffs'],['bell staff','iron book']]
 ],
 [
 ['brine-crawler','Brine Crawler','low bank blocker','hold','waits close to the ground at the wet edge, then grabs its near line','carapace ticks',
  [1.09,.28,1.48,.65,1.26,1.17,17,115,.75,.16,.09,.19],[1.27,1.47,1.29,'quadruped','serpent','forelegs','hindlegs'],
  ['shell brow','barnacle carapace','split shell pads','kelp belt','wet scales','claws','claws'],['claw','none']],
 ['kelp-dancer','Kelp Dancer','coast flanker','orbit','spends more time circling than stepping forward, threatening the flanks','kelp skirt spreads',
  [2.50,1.10,2.86,.57,1.34,2.16,15,84,.24,.99,.35,.25],[1.82,.75,.73,'biped','serpent','long','spring'],
  ['kelp bands','green scale vest','kelp sash','kelp skirt','webbed wraps','webbed feet','webbed gloves'],['barbed fork','wet lantern']],
 ['foam-hunter','Foam Hunter','surf ambusher','ambush','stays at head height below the shoreline and lunges into range','foam ripple',
  [1.72,.44,2.06,.41,1.09,2.68,16,81,.11,.42,.18,.51],[1.44,.96,1.01,'quadruped','serpent','forelegs','hindlegs'],
  ['wide gill crest','dark scales','shell spine','none','web scales','claws','talons'],['fangs','none']],
 ['salt-priest','Salt Priest','littoral controller','keep-away','backs off quickly and spaces a slow threat near the wash line','brine ring rises',
  [5.44,2.66,6.07,1.19,1.68,1.52,19,96,.28,.37,.93,.11],[2.07,.93,.95,'caster','serpent','long','wrap'],
  ['salt-encrusted hood','brine-thread robe','shell mantle','kelp cinch','cloth hem','white sandals','salt cuffs'],['brine staff','pearl orb']],
 ['reef-lug','Reef Lug','armor-first bruiser','approach','closes slowly under a shell guard until a short, heavy hit opens up','shell rolls forward',
  [1.60,.34,2.05,.78,1.46,1.26,27,154,.67,.11,.10,.21],[2.31,1.52,1.67,'heavy','serpent','thick','greaves'],
  ['coral crown','reef plate','coral pauldrons','kelp net belt','shell greaves','reef boots','coral gauntlets'],['reef hammer','shell shield']],
 ['shoal-splitter','Shoal Splitter','shoal charger','rush','starts a direct run at midrange and turns poorly until the finish','spine crests unlock',
  [2.69,.82,3.19,.74,1.54,3.05,23,105,.19,.13,.05,.73],[1.83,1.16,1.21,'quadruped','serpent','forelegs','hindlegs'],
  ['saw crest','striped scale hide','shell saddle','spine girdle','eel scales','claws','fin claws'],['fangs','none']],
 ['conch-echo','Conch Echo','retreating lure','bait','vacates the first attack lane then angles back into the counter','conch raised',
  [2.48,1.06,2.89,.53,1.46,1.97,15,70,.22,.58,.79,.27],[1.58,.80,.77,'spirit','serpent','slender','drift'],
  ['conch veil','gauze coat','fishbone mantle','kelp bobbles','gauze tail','none','finger wraps'],['hook staff','conch']],
 ['ebb-scissor','Ebb Scissor','fast coastal cutter','burst','chains short cuts near the bank, then leaves an opening to disengage','two claws open',
  [1.52,.34,1.82,.25,1.38,2.35,10,75,.12,.64,.26,.73],[1.58,.98,.94,'biped','serpent','long','spring'],
  ['scissor crest','dark scaled bodice','split shell cuffs','net sash','wrap leggings','webbed sandals','shell claws'],['twin claws','none']],
 ['pearl-nurse','Pearl Nurse','shoal support','support','stays behind the shoal to keep the rear approach under pressure','pearl lantern blooms',
  [5.25,2.81,5.95,.97,1.40,1.56,12,93,.30,.49,.86,.13],[1.88,.88,1.00,'caster','serpent','long','wrap'],
  ['white coral veil','layered pearl coat','pearl shell mantle','shell bead rope','long robe','sandals','pearl cuffs'],['pearl staff','lantern']]
 ],
 [
 ['sky-veil','Sky Veil','high wind skirmisher','keep-away','glides outward when the gap closes and threatens at broad range','hood trails lift',
  [6.13,2.93,6.58,.99,1.39,2.17,17,75,.12,.68,.96,.12],[1.93,.75,.63,'spirit','mask','long','drift'],
  ['cloud veil','sky robes','silk ribbons','cord sash','mist hem','none','silk wraps'],['wind staff','glass orb']],
 ['ragged-aurora','Ragged Aurora','wide-angle flanker','orbit','circles far enough to get beyond the usual close dodge','aurora bands bend',
  [2.83,1.26,3.15,.63,1.16,2.35,16,94,.18,.98,.39,.25],[1.86,.88,.80,'spirit','mask','long','drift'],
  ['aurora veil','purple cloak','feather mantle','wide sash','mist hem','none','light gloves'],['curved sword','silver charm']],
 ['falcon-ash','Falcon Ash','ridge dive ambusher','ambush','hovers at the approach edge, then closes into a narrow strike','feather cone folds',
  [1.83,.48,2.30,.34,1.53,3.18,19,69,.10,.54,.19,.58],[1.49,.85,.70,'spirit','mask','long','drift'],
  ['falcon hood','ash feather coat','dark wing mantle','ash cinch','torn hem','none','talons'],['claws','none']],
 ['white-torch','White Torch','mountaintop sentinel','hold','forces a deliberate entry into its guard, not a long pursuit','white torch grounded',
  [2.18,.79,2.66,.88,1.27,1.12,25,141,.89,.19,.07,.22],[2.36,1.31,1.42,'heavy','horned','thick','greaves'],
  ['white horn helm','frost plate','plate mantle','ragged white kilt','iron greaves','frost boots','plate gauntlets'],['torch hammer','ice shield']],
 ['thunder-echo','Thunder Echo','long ridge charger','rush','charges the visible lane and is exposed after passing its target','blue flash over shoulder',
  [2.64,.90,3.30,.92,1.80,3.29,28,120,.29,.08,.11,.83],[2.19,1.10,1.13,'spirit','skull','long','drift'],
  ['iron faceguard','storm sash coat','charged pauldrons','silk knot','wispy hem','none','light gauntlets'],['long spear','storm disk']],
 ['hollow-step','Hollow Step','false opening','bait','gives the widest feint distance before stepping back through the lane','shadow draws backward',
  [2.91,1.44,3.07,.44,1.44,2.02,13,78,.24,.66,.94,.34],[1.76,.78,.66,'spirit','mask','slender','drift'],
  ['half moon veil','ragged silks','drifting ribbons','waning moon belt','mist hem','none','silver cuffs'],['long blade','mirror']],
 ['storm-sew','Storm Sew','quick phase striker','burst','delivers short bursts at touching distance with long pauses between','pin lights align',
  [1.36,.31,1.70,.20,1.55,2.79,9,60,.08,.69,.28,.82],[1.47,.70,.65,'spirit','mask','slender','drift'],
  ['needle veil','stitched mantle coat','thin ribbons','tassel cord','rag hem','none','thin wraps'],['twin blades','none']],
 ['bell-weather','Bell Weather','long pulse support','support','leaves the front line open but pressures those who close from an exposed ridge','weather bell tilts',
  [6.29,3.01,6.80,1.26,1.73,1.44,16,104,.27,.42,.85,.13],[2.10,.98,.94,'caster','mask','long','wrap'],
  ['bronze bowl helm','dark blue robe','bell fringe','rope belt','weighted robe','soft boots','bronze cuffs'],['bell staff','signal lantern']],
 ['ridge-measure','Ridge Measure','steady ascent pursuer','approach','walks straight through long pauses and swings only within a fixed line','measuring rod extends',
  [2.03,.66,2.50,.71,1.22,1.81,21,108,.48,.32,.13,.28],[2.02,1.06,1.09,'biped','human','long','greaves'],
  ['weathered hood','blue quilted coat','measure cord mantle','map satchel belt','lined greaves','cleated boots','survey wraps'],['long axe','trail lantern']]
 ],
];
const hash=text=>{
 let h=2166136261;
 for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);
 return h>>>0;
};
const channels=['body','clothing','equipment','locomotion','tactics','telegraph','encounter'];
// A generator is an actual config operation. Recipes bind its inputs to one
// enemy; 378 recipes != 378 independent algorithms.
export const enemyKitGenerators=freezeDeep({
 body:(p,roll)=>({...p.body,height:+(p.body.height*(.975+.05*roll(17))).toFixed(3),
  width:+(p.body.width*(.971+.058*roll(31))).toFixed(3),bulk:+(p.body.bulk*(.98+.04*roll(41))).toFixed(3)}),
 clothing:(p,roll)=>({...p.clothing,palette:{...p.clothing.palette},weathering:+(.16+.47*roll(3)).toFixed(3),edgeWear:+(.12+.62*roll(5)).toFixed(3)}),
 equipment:p=>({...p.equipment}),
 locomotion:p=>({mode:p.tactics.mode,stance:p.body.stance,speed:p.tactics.moveSpeed,
  ...p.locomotion,burst:p.tactics.burst,
  lateral:p.tactics.strafe,reverse:p.tactics.retreat}),
 tactics:p=>({...p.tactics}),
 telegraph:(p,roll)=>({cue:p.tactics.telegraph,time:p.tactics.windup,recover:p.tactics.recover,variation:+roll(7).toFixed(3)}),
 encounter:p=>({region:p.region,regionId:regions[p.region][0],role:p.role,identity:p.id,behavior:p.tactics.trait})
});
function profile(row,region,slot){
 const [id,name,role,mode,trait,telegraph,tune,shape,wardrobe,gear]=row;
 const [preferredRange,minRange,maxRange,windup,recover,moveSpeed,strikeDamage,health,guard,strafe,retreat,burst]=tune;
 const [height,width,bulk,stance,head,arms,legs]=shape;
 const [headwear,torso,shoulder,waist,legwear,feet,hand]=wardrobe,[weapon,offhand]=gear;
 const [primary,secondary,trim,metal,leather]=palettes[region];
 const kitIds=Object.fromEntries(channels.map(kind=>[kind,'r13/'+kind+'/'+id]));
 return {
  id,name,family:regions[region][1],region,regionId:regions[region][0],slot,role,description:trait,
  tactics:{mode,trait,telegraph,preferredRange,minRange,maxRange,windup,recover,moveSpeed,strikeDamage,health,guard,strafe,retreat,burst,reach:maxRange,damage:strikeDamage},
  body:{height,width,bulk,stance,skin:pigments[(region+slot)%pigments.length],head,arms,legs},
  clothing:{head:headwear,torso,shoulder,waist,legs:legwear,feet,hand,palette:{primary,secondary:pigments[(region*2+slot)%pigments.length],trim,metal,leather,lining:secondary}},
  equipment:{weapon,offhand},kitIds,
  locomotion:{gait:stance==='quadruped'?'bound':stance==='spirit'?'float':stance==='heavy'?'plod':'stride'}
 };
}
export const enemyCatalog=freezeDeep(groups.flatMap((rows,region)=>rows.map((row,slot)=>profile(row,region,slot))));
const profilesById=new Map(enemyCatalog.map(p=>[p.id,p]));
const recipesById=new Map(enemyCatalog.flatMap(p=>channels.map(kind=>[p.kitIds[kind],{profile:p,kind}])));
export const enemyRecipeCount=recipesById.size;
export function getEnemyProfile(id){return profilesById.get(id)??null;}
export function getEnemiesForRegion(region){
 const index=typeof region==='string'?regions.findIndex(([id])=>id===region):region;
 return enemyCatalog.filter(p=>p.region===index);
}
function seedFor(p,seed){return typeof seed==='number'&&Number.isFinite(seed)?seed>>>0:hash(p.id+'/'+String(seed??'default'));}
function roller(seed,key){
 return value=>{
  let n=hash(seed+'/'+key+'/'+value);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
 };
}
export function runEnemyKit(id,seed){
 const entry=recipesById.get(id);
 if(!entry)return null;
 const {profile:p,kind}=entry,n=seedFor(p,seed);
 return {id,kind,profileId:p.id,seed:n,output:enemyKitGenerators[kind](p,roller(n,id))};
}
export function resolveEnemyRecipe(id,seed){
 const p=profilesById.get(id);
 if(!p)return null;
 const n=seedFor(p,seed);
 const recipes=Object.fromEntries(channels.map(kind=>[kind,runEnemyKit(p.kitIds[kind],n).output]));
 return {...p,...recipes,seed:n,palette:recipes.clothing.palette};
}
const component=(name,checks)=>({name,variants:checks.map(name=>({name,leaves:[{name:'validate '+name}]}))});
const semanticResponsibilities={
 body:[component('anatomy',['head silhouette','hip width','stance contact']),component('proportions',['body mass','height','limb envelope'])],
 clothing:[component('layers',['inner tunic','outer shell','shoulder outline']),component('closures',['waist belt','hand finish','footwear contact'])],
 equipment:[component('equipment sockets',['main hand silhouette','offhand alignment']),component('material cues',['primary surface','readable edge'])],
 locomotion:[component('movement language',['footfall cadence','lateral movement','reverse gait']),component('ground contact',['supported slope','stationary stance'])],
 tactics:[component('range window',['approach line','attack reach','disengage threshold']),component('timing',['windup','recovery','burst']),component('defense',['guard','retreat'])],
 telegraph:[component('advance warning',['visual readability','timing correspondence']),component('attack recovery',['pose reset','movement release'])],
 encounter:[component('regional placement',['role contrast','path clearance']),component('integration checks',['hit response','clean reset'])]
};
export const enemySemanticTree=freezeDeep({
 name:'Enemies',domains:enemyRegions.map(region=>({name:region.family,id:region.id,
  archetypes:getEnemiesForRegion(region.index).map(p=>({name:p.name,id:p.id,role:p.role,
   kits:channels.map(kind=>({name:kind,id:p.kitIds[kind],components:semanticResponsibilities[kind]}))}))
 }))
});
