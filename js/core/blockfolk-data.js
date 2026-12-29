// Blockfolk heroes (blockfolk.html): the choices, and the check every saved or pasted hero code goes through.
import { cleanCreature } from './blockcreature-data.js';
import { cleanItem } from './blockitem-data.js';
export const HUM=['#f1c7a5','#d9a27c','#b97a52','#8a5636','#5c3a24'];
export const RACES={
 Human:{skins:HUM,hair:'short',face:'heroic'},
 Elf:{skins:['#f6dcc4','#e8bf9a','#c9a07a','#a7b8c9','#8c6b8f'],h:1.08,w:.88,head:.95,ears:'elf',hair:'long',face:'heroic'},
 Dwarf:{skins:['#f0c2a0','#d6a07a','#b07a52','#8a5a3a','#6b4a3a'],h:.7,w:1.22,head:1.05,hair:'short',beard:'long',face:'heroic'},
 Halfling:{skins:HUM,h:.6,w:.95,head:1.05,ears:'small',hair:'short',face:'heroic'},
 Gnome:{skins:HUM,h:.55,w:.9,head:1.15,ears:'small',nose:1,hair:'mohawk',beard:'short',face:'heroic'},
 'Half-Orc':{skins:['#8fae6b','#7a9a5a','#6b8a6b','#9aa07a','#5f7a4f'],h:1.1,w:1.25,tusks:1,hair:'mohawk',face:'heroic'},
 Tiefling:{skins:['#c94a4a','#a53a5a','#7a3a8a','#d98a7a','#5a6ab0'],horns:'tief',tail:'tief',glow:1,hair:'long',face:'heroic'},
 Dragonborn:{skins:['#b83a2a','#2e7d4f','#2f5fb0','#d9a83a','#c9ced6'],h:1.12,w:1.15,snout:1,horns:'drag',tail:'drag',scales:1,hair:'bald',face:'heroic'},
 Tabaxi:{skins:['#d9a05a','#e8d6b8','#6b5a4a','#3a3434','#c97a3a'],h:1.02,w:.9,ears:'cat',tail:'cat',cat:1,hair:'bald',face:'heroic'},
 Goliath:{skins:['#a7a8a2','#8f948f','#b6a99a','#7a7f86','#c9c2b6'],h:1.25,w:1.3,head:.95,marks:1,hair:'bald',face:'heroic'},
 Aasimar:{skins:['#f6e2cf','#e0bfa0','#c9926a','#9a6a4a','#d9d6e8'],halo:1,glow:1,hair:'long',face:'heroic'},
 Goblin:{skins:['#7aa64a','#9ab84a','#c2a04a','#6b8a3a','#a0b07a'],h:.55,w:.9,head:1.2,ears:'goblin',hair:'bald',face:'heroic'},
 // face / legs / cape: what a new hero of that race starts with
 Fairy:{skins:['#f6dcc4','#d9f0c8','#c8d8f6','#f2c8e0','#b97a52'],h:.9,w:.82,head:1.2,ears:'elf',hair:'long',face:'heroic',cape:'fairywings'},
 Dhampir:{skins:['#e8e0e4','#d6c8cc','#bfb0b8','#a89aa8','#8a7580'],ears:'elf',hair:'long',face:'heroic'},
 Werewolf:{skins:['#6b5a4a','#8a8a90','#3a3434','#a8784a','#d9d4cc'],h:1.1,w:1.2,ears:'cat',tail:'wolf',snout:1,glow:1,hair:'bald',face:'heroic',legs:'paws'},
 Spiderkin:{skins:['#65516e','#49495e','#73535b','#475a55'],w:1.05,ears:'elf',hair:'long',face:'heroic',legs:'spider'},
 Centaur:{skins:HUM,w:1.05,ears:'elf',tail:'horse',hair:'long',face:'heroic',legs:'centaur'},
 Satyr:{skins:HUM,h:.95,ears:'goblin',horns:'ram',beard:'short',hair:'short',face:'heroic',legs:'goat'},
 Minotaur:{skins:['#8a6a4a','#6b4a2e','#a8845a','#4a3a34','#c9ab8a'],h:1.15,w:1.35,head:1.05,ears:'goblin',horns:'bull',tail:'bull',snout:1,hair:'bald',face:'heroic',legs:'hooves'},
 Firbolg:{skins:['#9ab0c8','#a8b8a0','#c8a89a','#8aa0b0','#d9bfa8'],h:1.2,w:1.2,ears:'elf',hair:'long',face:'heroic'},
 Lizardfolk:{skins:['#4a7a3a','#6b8a4a','#2e6b5a','#8a8a4a','#5a5a3a'],h:1.08,w:1.12,ears:'none',tail:'drag',snout:1,scales:1,hair:'bald',face:'heroic',legs:'talons'},
 Aarakocra:{skins:['#4a6ab0','#b0483a','#d9c8a8','#6b5a4a','#2e7d6f'],h:.98,w:.9,ears:'none',snout:1,hair:'bald',face:'heroic',legs:'talons',cape:'featherwings'},
 Harengon:{skins:['#d9c4a8','#a8886a','#f0ece4','#6b5a50','#c9905a'],h:.92,w:.95,ears:'rabbit',tail:'bunny',hair:'bald',face:'heroic',legs:'paws'},
 Zombie:{skins:['#9a9ea0','#8a8e92','#a8a8a4','#7a7e82','#b0b0ac'],hair:'short',mark:'bitten',face:'heroic'},
 Kobold:{skins:['#a8542e','#7a4a2e','#b8683a','#6b4a3a','#8a5a3a'],h:.6,w:.85,head:1.15,ears:'none',horns:'drag',tail:'drag',snout:1,scales:1,hair:'bald',face:'heroic'},
 Dryad:{skins:['#8fae6b','#6b8a4a','#a07a52','#7a6a3a','#9ab87a'],h:1.02,w:.9,ears:'elf',horns:'antlers',hair:'long',face:'heroic'},
 Mermaid:{skins:['#6ab0c8','#8ad0c0','#a0c8d8','#7a9ad0','#5ac0a8'],w:.92,ears:'elf',legs:'fish',hair:'long',glow:1,face:'heroic'},
 'Half-Elf':{skins:HUM,h:1.03,w:.95,ears:'elf',hair:'long',face:'heroic'},
 Demon:{skins:['#b83a2a','#8a2a3a','#6a2a5a','#4a3a4a','#c9503a'],h:1.12,w:1.1,ears:'goblin',horns:'tief',tail:'tief',glow:1,hair:'bald',face:'heroic'},
 Changeling:{skins:['#d8d8dc','#c8c8d0','#b8b8c4','#e0dcd8','#a8a8b4'],ears:'none',hair:'short',face:'heroic'},
 Slime:{skins:['#22a05c','#2a9ac0','#6ab02a','#b06ad8','#e07aa8','#e0a83a'],w:1.1,ears:'none',hair:'bald',glow:1,style:'bare',cape:'none',shoulders:'none',face:'heroic',top:'#22805a',bot:'#22805a',trim:'#7ae8b0'},
 Mushroomkin:{heights:[.5,3],skins:['#d8c8a8','#c87a6a','#a8825a','#e8e0d0','#b89aa8','#4a2c26'],w:1.05,head:1.1,ears:'none',hair:'bald',hat:'mushroom',style:'leather',cape:'backpack',neck:'scarf',boots:'leather',shoulders:'none',top:'#8a7a58',bot:'#5a4a34',trim:'#9a4a36',face:'heroic'}
};
export const CLASSES={
 Fighter:{top:'#8a2f2f',bot:'#4a3a2a',trim:'#c4cad3',style:'plate',main:'sword',off:'shield',hat:'none',cape:'cape'},
 Wizard:{top:'#2d4fa1',bot:'#2a2a44',trim:'#e0b84a',style:'robe',main:'staff',off:'book',hat:'wizard',cape:'none'},
 Rogue:{top:'#2b2b33',bot:'#1f1f25',trim:'#7a5230',style:'leather',main:'dagger',off:'dagger',hat:'hood',cape:'none'},
 Ranger:{top:'#3f6b3a',bot:'#5a4630',trim:'#7a5230',style:'leather',main:'none',off:'bow',hat:'hood',cape:'cape'},
 Cleric:{top:'#e9e4d6',bot:'#8f8a7a',trim:'#e0b84a',style:'robe',main:'mace',off:'shield',hat:'none',cape:'none'},
 Paladin:{top:'#3a5aa6',bot:'#5a5a66',trim:'#e0b84a',style:'plate',main:'sword',off:'shield',hat:'helm',cape:'cape'},
 Barbarian:{top:'#7a5a3a',bot:'#6b4a2a',trim:'#a88a5c',style:'bare',main:'axe',off:'none',hat:'none',cape:'none'},
 Bard:{top:'#b23a7a',bot:'#3a2a5a',trim:'#f2c94c',style:'cloth',main:'none',off:'lute',hat:'cap',cape:'none'},
 Druid:{top:'#6b5a3a',bot:'#3f5a34',trim:'#9bc46a',style:'robe',main:'staff',off:'none',hat:'none',cape:'cape'},
 Monk:{top:'#d9822b',bot:'#8a4a1f',trim:'#5a2a12',style:'cloth',main:'none',off:'none',hat:'none',cape:'none'},
 Sorcerer:{top:'#6a2fa1',bot:'#2a1a3a',trim:'#e57ad6',style:'robe',main:'none',off:'orb',hat:'none',cape:'none'},
 Warlock:{top:'#2a1a33',bot:'#1a1020',trim:'#7cf2c0',style:'cloth',main:'rod',off:'book',hat:'hood',cape:'cape'}
};
export const HAIRS=['bald','short','long','mohawk','bun','braids'],BEARDS=['none','stubble','short','long'];
export const HATS=['none','hood','wizard','helm','horned','crown','circlet','cap','feather','tophat','bandana','mushroom','toadstool'],STYLES=['cloth','leather','studded','hide','chain','scale','plate','robe','coat','bare'],CAPES=['none','cape','long','quiver','backpack','featherwings','batwings','fairywings'];
export const ITEMS=['none','sword','greatsword','rapier','dagger','axe','mace','hammer','flail','club','spear','trident','scythe','halberd','glaive','pike','lance','maul','scimitar','sickle','staff','rod','wand','bow','crossbow','shield','towershield','buckler','book','orb','lute','torch','lantern','potion','tankard','skull','banner'];
// body parts and extras: the first choice is the default ('race' and 'auto' follow the race or outfit)
export const PARTS={alt:['normal','thrall'],sex:['male','female'],head:['normal','round','square','long','skull','beast','bird','heroic'],torso:['normal','slim','broad','belly','heroic'],arms:['normal','muscular','bone','claws','metal'],legs:['normal','bone','metal','hooves','peg','goat','paws','talons','centaur','spider','fish'],
 ears:['race','none','round','elf','goblin','cat','rabbit'],horns:['race','none','tief','drag','antlers','ram','bull'],tail:['race','none','drag','cat','tief','wolf','horse','bull','bunny'],face:['none','glasses','eyepatch','mask','monocle'],neck:['none','scarf','amulet','apron'],mark:['none','scar','tattoo','burn','bitten','extra','missing'],markAt:['cheek','forehead','eye','nose','mouth','ear'],gloves:['none','leather'],boots:['none','leather'],shoulders:['auto','none','pauldrons','spikes','fur']};
// how the face looks: [how open the eyes are, brow tilt (inner end down: +), brow up, mouth wide, mouth open, corners up]. Only kept when it is not calm, so older codes stay the same
export const MOODS={calm:null,smile:[.95,.1,.03,.4,.045,.09],grin:[.8,.12,.05,.46,.15,.1],angry:[.8,.5,-.05,.36,.045,-.07],shout:[.9,.5,-.04,.36,.24,0],sad:[.85,-.38,.05,.3,.045,-.09],afraid:[1.45,-.32,.12,.24,.13,-.04],surprised:[1.6,0,.17,.18,.2,0],tired:[.45,-.12,.02,.28,.045,-.03],smug:[.6,.12,.04,.34,.045,.06]};
export const SLIDERS={height:[.7,1.4],build:[.75,1.4],headSize:[.7,1.45],armLen:[.75,1.35],legLen:[.7,1.35],thick:[.6,1.6]}; // all 1 to start
export const HAIRC=['#2a1d14','#5a3a22','#8a5a2a','#c98a3a','#e8d08a','#c94a2a','#e8e6e0','#4a5aa6','#7a3a8a','#1c1c1c'];
export const EYES=['#3a6ab0','#4a8a3a','#6b4a2a','#c9a03a','#d94a4a','#a64ac9','#e8e8e8','#1c1c1c'];
export const SY1=['Bal','Thor','Ely','Mor','Kae','Vex','Lun','Dra','Bri','Gim','Zan','Ori','Fen','Syl','Ruk','Ash','Tam','Quill'];
export const SY2=['dric','wyn','ra','gar','iel','ix','ora','ek','mir','ana','os','ith','bek','elle'];
export const SCALE={Spiderkin:[1.08,1],Slime:[1,1],Human:[1,1],Elf:[.95,1.06],Dwarf:[.85,.78],Halfling:[.545,.9],Gnome:[.61,.85],'Half-Orc':[1.06,1],Tiefling:[1,1],Dragonborn:[1.1,1],Tabaxi:[1.05,1.04],Goliath:[1.3,1],Aasimar:[1.02,1],Goblin:[.63,.85],Fairy:[.5,1],Dhampir:[1,1.02],Werewolf:[1.1,1],Centaur:[1.08,1],Satyr:[.96,.98],Minotaur:[1.2,.96],Firbolg:[1.24,1.06],Lizardfolk:[1.08,1],Aarakocra:[.96,1.02],Harengon:[.86,1.04],Zombie:[1,1],Kobold:[.6,.88],Dryad:[1.02,1.05],Mermaid:[1,1],Demon:[1.12,1],Changeling:[1,1],Mushroomkin:[1.15,.9],'Half-Elf':[.98,1.03]};
export const UPI=17.85/68; // model units per inch (base human = 5'8")

const HEX=/^#[0-9a-f]{6}$/i;
// A hero code with every value checked; anything missing or unknown takes the class or race default. Throws without a race and class.
export function cleanHero(c){
 if(c&&c.creature)return withHeld(cleanCreature(c),c); // a monster (blockcreature.html)
 if(!c||!Object.hasOwn(RACES,c.race)||!Object.hasOwn(CLASSES,c.cls))throw new Error('That code is missing a valid race or class.');
 const R=RACES[c.race],K=CLASSES[c.cls],n={race:c.race,cls:c.cls,name:String(c.name||'').slice(0,40)};
 for(const [k,list,d] of [['hair',HAIRS,R.hair],['beard',BEARDS,R.beard||'none'],['hat',HATS,R.hat||K.hat],['main',ITEMS,K.main],['off',ITEMS,K.off],['style',STYLES,R.style||K.style],['cape',CAPES,R.cape||K.cape]])n[k]=list.includes(c[k])?c[k]:d;
 for(const [k,d] of [['skin',R.skins[0]],['hairC',HAIRC[0]],['eye',EYES[0]],['top',R.top||K.top],['bot',R.bot||K.bot],['trim',R.trim||K.trim]])n[k]=HEX.test(c[k])?c[k]:d;
 for(const [k,list] of Object.entries(PARTS))n[k]=list.includes(c[k])?c[k]:(k==='legs'&&R.legs)||(k==='head'&&R.face)||(k==='mark'&&R.mark)||(k==='neck'&&R.neck)||(k==='boots'&&R.boots)||(k==='shoulders'&&R.shoulders)||list[0];
 for(const [k,[lo,hi]] of Object.entries(SLIDERS)){const v=Number(c[k]??1),[min,max]=k==='height'&&R.heights||[lo,hi];n[k]=Number.isFinite(v)?Math.min(max,Math.max(min,v)):1}
 if(Object.hasOwn(MOODS,c.mood)&&c.mood!=='calm')n.mood=c.mood;
 return withHeld(n,c)}
// held: an item of your own (Blockitem) in the main hand, instead of `main`
function withHeld(n,c){if(c.held)try{n.held=cleanItem(c.held)}catch{}return n}
// An upright monster that is one of the hero races, as the hero code it is drawn from. Its race gives the shape of the
// head, ears, legs and tail; its size stays the monster's own, whatever the race's height.
export function folkHero(c){
 const dye=(hex,by)=>'#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*by)).toString(16).padStart(2,'0')).join('');
 return{...cleanHero({race:c.folk,cls:'Monk',skin:c.skin,hairC:c.hair,eye:c.glow,top:c.accent,bot:dye(c.accent,.65),trim:dye(c.accent,1.5),style:c.wear,hat:c.hat,beard:c.beard,cape:c.back,main:c.main,off:c.off,torso:'heroic',
  arms:c.arms==='claws'?'claws':'normal',shoulders:'auto',horns:{horns:'drag',spikes:'tief',antlers:'antlers'}[c.horns]||'race',tail:c.tail==='none'?'race':'tief',
  build:c.bulk,headSize:c.headSize,armLen:c.limbLen,legLen:c.limbLen}),height:1/SCALE[c.folk][0]}}
// what a new hero of this race, class and body starts with
const startOf=({race,cls,sex})=>{const h=cleanHero({race,cls,sex});if(sex==='female')h.beard='none';return h};
const FOLLOWS=['skin','hair','beard','legs','head','mark','cape','top','bot','trim','style','main','off','hat'];
// A new race, class or body only changes what was still at its starting value; anything chosen stays.
export function switchHero(hero,key,value){
 const next={...hero,[key]:value},was=startOf(hero),now=startOf(next);
 for(const k of FOLLOWS)if(hero[k]===was[k])next[k]=now[k];
 // a skin from the old race's swatches does not carry to a race without it; a custom colour does
 if(key==='race'&&RACES[hero.race].skins.includes(hero.skin)&&!RACES[value].skins.includes(hero.skin))next.skin=now.skin;
 return next}

// thralls are townsfolk taken over by a mind flayer: common people, plain clothes, whatever was to hand
const FOLK={race:['Human','Human','Human','Human','Elf','Dwarf','Halfling','Gnome','Half-Orc','Tiefling','Goblin'],style:['cloth','cloth','cloth','coat','leather','robe','hide'],
 main:['none','none','none','club','dagger','torch','spear','hammer','scythe','lantern','tankard'],hat:['none','none','none','cap','hood','bandana'],cloth:['#6b5a48','#55604a','#5a5560','#7a6a55','#4a5058','#6e4a42','#8a8272','#3f4640']};
export function randomHero(alt='normal',random=Math.random){
 const pick=a=>a[random()*a.length|0],thrall=alt==='thrall';
 const h=cleanHero({race:pick(thrall?FOLK.race:Object.keys(RACES)),cls:pick(Object.keys(CLASSES))}),R=RACES[h.race];
 Object.assign(h,{skin:pick(R.skins),hair:random()<.6?R.hair:pick(HAIRS),hairC:pick(HAIRC),eye:pick(EYES),beard:R.beard||(random()<.25?pick(BEARDS):'none')});
 for(const [k,list] of Object.entries(PARTS))h[k]=random()<(thrall?0:.12)?pick(list):list[0];
 if(random()<.5){h.sex='female';h.beard='none'}
 for(const k of Object.keys(SLIDERS))h[k]=random()<.3?Math.round((.85+random()*.3)*20)/20:1;
 if(random()<.3)h.hat=pick(HATS);if(random()<.25)h.cape=pick(CAPES);
 if(thrall)Object.assign(h,{style:pick(FOLK.style),top:pick(FOLK.cloth),bot:pick(FOLK.cloth),trim:pick(FOLK.cloth),main:pick(FOLK.main),off:'none',hat:pick(FOLK.hat),cape:R.cape||'none'});
 if(R.legs)h.legs=R.legs;if(R.mark)h.mark=R.mark;if(R.face)h.head=R.face;if(R.cape)h.cape=R.cape;
 return Object.assign(h,{alt,name:pick(SY1)+pick(SY2)})}
