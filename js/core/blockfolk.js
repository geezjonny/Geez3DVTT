// Blockfolk's faceted low-poly heroes, built in code. blockfolk.html poses them; the table uses them as token minis.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RACES, SCALE, UPI, PARTS, SLIDERS, MOODS, cleanHero, folkHero } from "./blockfolk-data.js";
import { buildCreature, moveCreature, clipped, oozeHand } from "./blockcreature.js";
import { buildItem } from "./blockitem.js";
import { cleanCreature, PRESETS } from "./blockcreature-data.js";
import { RACE_PARTS, RACE_FACE } from "./raceparts-data.js";

const BONE='#e8dfc8',FUR='#8a6a4a';
const METAL='#c4cad3',WOOD='#7a5230',GOLD='#e0b84a',LEATHER='#6b4a2e';
let S={},refs={};
const shade=(hex,a)=>{a=Math.max(-.95,Math.min(.95,a));const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=a<0?0:255,p=Math.abs(a);r=Math.round(r+(t-r)*p);g=Math.round(g+(t-g)*p);b=Math.round(b+(t-b)*p);return'#'+((1<<24)|(r<<16)|(g<<8)|b).toString(16).slice(1)};
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const rng=seed=>()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
export function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t}
const LC={},lin=hex=>LC[hex]||(LC[hex]=new THREE.Color(hex));
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
let jr=rng(7);
const MK=(o)=>new THREE.MeshStandardMaterial(Object.assign({vertexColors:true,flatShading:true,roughness:.82,metalness:0},o));
const BASE=MK({}),DBL=MK({side:THREE.DoubleSide}),METALM=MK({roughness:.3,metalness:.7}),METALD=MK({roughness:.3,metalness:.7,side:THREE.DoubleSide});
const cache={};
const glow=hex=>cache['g'+hex]||(cache['g'+hex]=new THREE.MeshBasicMaterial({color:hex}));
const GEL=MK({transparent:true,opacity:.85,roughness:.25,userData:{gel:true}}); // see-through, wet-looking
const gel=(mesh,hex)=>{if(hex)mesh.geometry=solid(mesh.geometry,hex);mesh.material=GEL;return mesh};
const MM=hex=>({metal:hex});
const haloT=tex(64,64,x=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64)});
haloT.magFilter=haloT.minFilter=THREE.LinearFilter;
const haloM=hex=>cache['h'+hex]||(cache['h'+hex]=new THREE.SpriteMaterial({map:haloT,color:hex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));
function addGlow(mesh,hex,size){const sp=new THREE.Sprite(haloM(hex));sp.scale.set(size,size,1);mesh.add(sp);return mesh}
function faceColors(g,colOf){const p=g.attributes.position,c=new Float32Array(p.count*3);
 for(let t=0;t<p.count/3;t++){const k=lin(colOf(t)),j=1+(jr()-.5)*.1;for(let v=0;v<3;v++){const i=(t*3+v)*3;c[i]=k.r*j;c[i+1]=k.g*j;c[i+2]=k.b*j}}
 g.setAttribute('color',new THREE.BufferAttribute(c,3));return g}
function solid(geo,hex){const g=geo.index?geo.toNonIndexed():geo;g.computeVertexNormals();return faceColors(g,()=>hex)}
function add(p,geo,m,x=0,y=0,z=0){let mt=m;
 if(typeof m==='string'){geo=solid(geo,m);mt=BASE}else if(m&&m.metal){geo=solid(geo,m.metal);mt=m.dbl?METALD:METALM}
 const me=new THREE.Mesh(geo,mt);me.position.set(x,y,z);p.add(me);return me}
const sph=(p,r,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,seg=0)=>{const me=add(p,new THREE.IcosahedronGeometry(r,seg>=8?1:0),m,x,y,z);me.scale.set(sx,sy,sz);return me};
const cyl=(p,rt,rb,h,m,x=0,y=0,z=0,seg=6)=>add(p,new THREE.CylinderGeometry(rt,rb,h,Math.min(seg,8)),m,x,y,z);
const cone=(p,r,h,m,x=0,y=0,z=0,seg=5)=>add(p,new THREE.ConeGeometry(r,h,Math.min(seg,6)),m,x,y,z);
const box=(p,w,h,d,m,x=0,y=0,z=0)=>add(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
function grp(p,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g}
const ctr=a=>a.reduce((s,v)=>s.add(v),new THREE.Vector3()).divideScalar(a.length);
// sculpted tube: rings of [pos, rx, rz(or ry), offX, offZ(or offY)] along y or z
function tube(rings,o){const n=o.n||7,ax=o.axis||'y',cols=o.cols||['#888'],tri=[],tc=[];
 const Rg=rings.map(r=>{const a=[];for(let k=0;k<n;k++){const t=k/n*Math.PI*2,u=Math.sin(t)*r[1]+(r[3]||0),w=Math.cos(t)*r[2]+(r[4]||0);a.push(ax==='y'?new THREE.Vector3(u,r[0],w):new THREE.Vector3(u,w,r[0]))}return a});
 const push=(a,b,c,ref,hex)=>{const nr=new THREE.Vector3().subVectors(b,a).cross(new THREE.Vector3().subVectors(c,a)),ce=a.clone().add(b).add(c).divideScalar(3).sub(ref);if(nr.dot(ce)<0){const q=b;b=c;c=q}tri.push(a,b,c);tc.push(hex)};
 for(let i=0;i<Rg.length-1;i++){const hex=cols[Math.min(i,cols.length-1)],mid=ctr(Rg[i]).add(ctr(Rg[i+1])).multiplyScalar(.5);
  for(let k=0;k<n;k++){const a=Rg[i][k],b=Rg[i][(k+1)%n],c=Rg[i+1][(k+1)%n],d=Rg[i+1][k];push(a,b,c,mid,hex);push(a,c,d,mid,hex)}}
 const L=Rg.length-1;
 if(o.cap0!==false){const c0=ctr(Rg[0]),ref=ctr(Rg[1]);for(let k=0;k<n;k++)push(c0,Rg[0][k],Rg[0][(k+1)%n],ref,cols[0])}
 if(o.cap1!==false){const c1=ctr(Rg[L]),ref=ctr(Rg[L-1]);for(let k=0;k<n;k++)push(c1,Rg[L][k],Rg[L][(k+1)%n],ref,cols[Math.min(L-1,cols.length-1)])}
 const pos=new Float32Array(tri.length*3);tri.forEach((v,i)=>{pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.computeVertexNormals();return faceColors(g,t=>tc[t])}
function T(p,rings,o={},x=0,y=0,z=0){const me=new THREE.Mesh(tube(rings,o),o.metal?(o.dbl?METALD:METALM):o.dbl?DBL:BASE);me.position.set(x,y,z);p.add(me);return me}

// a Blockbench part from raceparts-data.js: its right half, mirrored for the left. fit moves each point (smaller ears, tusks).
// muzzle (a colour) paints the skin in front of the face, judged before fit moves it
function racePart(p,name,colors,fit=v=>v,muzzle){const {v,f}=RACE_PARTS[name];
 for(const s of [1,-1])for(const [slot,ids] of Object.entries(f)){const pos=[],nose=[];
  for(let i=0;i<ids.length;i+=3){const t=ids.slice(i,i+3);if(s<0)t.reverse();
   const mid=a=>(v[t[0]*3+a]+v[t[1]*3+a]+v[t[2]*3+a])/3,out=muzzle&&(slot==='skin'||slot==='shade')&&mid(2)>112&&mid(1)<115?nose:pos;
   for(const k of t){const [x,y,z]=fit([v[k*3]/100,v[k*3+1]/100,v[k*3+2]/100]);out.push(s*x,y,z)}}
  for(const [points,hex] of [[pos,colors[slot]],[nose,muzzle]])if(points.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));add(p,g,hex)}}}
const BORROWS={'Half-Elf':'Elf',Dryad:'Elf',Mermaid:'Elf',Spiderkin:'Elf',Changeling:'Human',Zombie:'Human',Mushroomkin:'Human',Slime:'Human',Demon:'Tiefling',Kobold:'Dragonborn'};
// races with no sculpt of their own borrow the closest head, until they get one
for(const [race,from] of Object.entries(BORROWS))
 for(const f of ['','.f']){RACE_PARTS['head.'+race+f]=RACE_PARTS['head.'+from+f];RACE_FACE[race+f]=RACE_FACE[from+f]}
// [length, width] of the muzzles that were too small to read on the table
const SNOUTS={Dragonborn:[1.4,1.18],Lizardfolk:[1.5,1.15],Werewolf:[1.25,1.2]};
const snout=([len,wide])=>([x,y,z])=>{const t=Math.max(0,Math.min(1,(z-.85)/.35));return[x*(1+(wide-1)*t),y,z>.85?.85+(z-.85)*len:z]};
// hair, hoods, helms and bandanas on a heroic head: its own skull, cut along a line and lifted off it
function skullCap(head,fem,m,grow,keep){const {v,f}=RACE_PARTS['head.Human'+(fem?'.f':'')],points=[];
 for(const s of [1,-1])for(const ids of Object.values(f))for(let i=0;i<ids.length;i+=3){const t=ids.slice(i,i+3);if(s<0)t.reverse();for(const k of t)points.push(new THREE.Vector3(s*v[k*3]/100,v[k*3+1]/100,v[k*3+2]/100))}
 const g=clipped(new THREE.BufferGeometry().setFromPoints(points),keep).translate(0,-1.2,0).scale(grow,grow,grow).translate(0,1.2,0);
 return add(head,g,m)}
// a hairline: keeps what is above these [front-to-back z, height y] points
const above=knots=>p=>p.y-along(knots,p.z);
const HAIRLINE=above([[-1.1,.55],[-.45,.85],[0,1.45],[.55,1.64],[1.1,1.66]]),HELMLINE=above([[-1.1,.7],[-.2,.95],[.45,1.45],[.7,1.64],[1.1,1.64]]),BANDLINE=above([[-1.1,1.1],[0,1.5],[.6,1.65],[1.1,1.66]]);
const HOODLINE=p=>Math.max(p.y-1.6,Math.min(.5-p.z,p.y-.15));
// trim that lies on the skull: the strip just above a cap's cut line, lifted a touch further than the cap
const rim=(head,fem,m,grow,line,wide)=>skullCap(head,fem,m,grow,p=>Math.min(line(p),wide-line(p)));

// Heroic torsos, per race: hips, waist, chest, shoulders, depth, arm thickness, neck, leg thickness, as multiples of the
// plain figure. Only ring sizes change, so every outfit and armour piece follows the body.
const TORSOS={Human:[.98,.86,1.36,1.34,1.16,1.38,1.3,1.22],Elf:[.88,.74,1.08,1.14,.94,1.06,1,1.02],Dwarf:[1.08,1.16,1.38,1.28,1.3,1.5,1.55,1.4],Halfling:[1.06,1.04,1.14,1.1,1.1,1.15,1.1,1.16],Gnome:[1.08,1.16,1.12,1.04,1.16,1.14,1.1,1.14],
 'Half-Orc':[.96,.9,1.5,1.46,1.3,1.65,1.65,1.4],Tiefling:[.92,.8,1.22,1.24,1.06,1.2,1.15,1.12],Dragonborn:[1.02,.96,1.5,1.4,1.34,1.55,1.6,1.4],Tabaxi:[.88,.72,1.18,1.18,1,1.12,1.1,1.1],Goliath:[1,.94,1.52,1.48,1.34,1.7,1.7,1.45],
 Aasimar:[.94,.82,1.3,1.3,1.1,1.28,1.2,1.16],Goblin:[.88,.76,.98,1,.98,.94,.9,.94],Fairy:[.86,.72,.92,.96,.9,.82,.85,.88],Dhampir:[.9,.78,1.18,1.22,1,1.15,1.1,1.08],
 Werewolf:[.92,.82,1.46,1.42,1.3,1.55,1.6,1.3],Centaur:[1.1,.9,1.34,1.3,1.16,1.35,1.35,1.2],Satyr:[.96,.82,1.2,1.2,1.06,1.18,1.15,1.15],Minotaur:[1,.96,1.56,1.5,1.36,1.7,1.85,1.5],Firbolg:[1.04,1.06,1.38,1.34,1.24,1.45,1.5,1.38],
 Lizardfolk:[.96,.86,1.28,1.24,1.14,1.28,1.4,1.2],Aarakocra:[.84,.72,1.16,1.12,1.16,.94,.95,.9],Harengon:[1,.82,1,1,1,.95,.95,1.18]};
for(const [race,from] of Object.entries(BORROWS))TORSOS[race]=TORSOS[from];
const FEMALE=[1.16,.84,.82,.78,.95,.68,.68,.88];
const along=(knots,y)=>{let i=0;while(i<knots.length-2&&y>knots[i+1][0])i++;const [[a,u],[b,v]]=[knots[i],knots[i+1]];return u+(v-u)*Math.max(0,Math.min(1,(y-a)/(b-a)))};
export function heroTorso(race,fem){const [hip,waist,chest,shoulder,depth,arm,neck,leg]=(TORSOS[race]||TORSOS.Human).map((v,i)=>fem?v*FEMALE[i]:v); // y: 0 hips .. 5.25 neck
 return{hip,shoulder,arm,neck,leg,
  x:y=>along([[.3,Math.max(hip,leg*1.06)],[1.2,waist],[2,waist],[3.8,chest],[4.6,shoulder],[5.25,neck]],y),
  z:y=>along([[.3,Math.max((hip+1)/2,leg*1.02)],[1.2,waist*depth],[2.2,waist*depth],[3.8,depth*1.06],[4.6,depth],[5.25,neck]],y),
  push:y=>(fem?.2:.07)*Math.max(0,1-Math.abs(y-3.6)/1.2)}} // chest forward

// Foundry shares held items that have no kit equivalent; Classic's item path stays the same.
const DEEP=1.25,HEAD=1.15; // fuller from the side, and a chunkier head
export const HAND=1.4; // how much bigger than true-to-arm the hands are
// One glove, faceted like the figures' hands: wrist at the origin, fingers up, thumb toward -s.
function glove(g,s,leather=LEATHER,cuff=shade(LEATHER,-.35),trim=GOLD){
 const dark=shade(leather,-.14);
 T(g,[[-.62,.36,.23],[-.54,.37,.24],[-.14,.25,.17],[-.02,.23,.15]],{n:8,cols:[trim,cuff,cuff]});   // flared gauntlet cuff
 T(g,[[-.04,.25,.17],[.06,.25,.17]],{n:8,cols:[trim]});                                               // wrist strap
 T(g,[[.04,.21,.13],[.24,.27,.15],[.52,.3,.14],[.64,.27,.11]],{n:6,cols:[leather,leather,dark]});   // palm
 [[-.19,.36],[-.065,.46],[.065,.49],[.19,.41]].forEach(([x,len])=>{const at=s<0?x:-x;                  // little finger on the outside
  T(g,[[.6,.075,.09,at,0],[.6+len*.55,.068,.082,at,.015],[.6+len,.045,.055,at,.05]],{n:6,cols:[leather,dark]})});
 const th=grp(g,-s*.22,.2,.02);th.rotation.z=s*.75;                                                  // thumb
 T(th,[[0,.11,.11],[.22,.09,.095],[.42,.05,.055]],{n:6,cols:[leather,dark]})}
export function buildGloves(leather,cuff,trim){
 const pair=new THREE.Group();
 for(const s of [-1,1])glove(grp(pair,s*.62,0,0),s,leather,cuff,trim);
 pair.scale.setScalar(HAND);
 return pair}
// One boot, faceted like the figures' legs: ankle at the origin, toe toward +z, sole .55 below.
function boot(g,leather=LEATHER,cuff=shade(LEATHER,-.35),trim=GOLD){
 const dark=shade(leather,-.14),sole=shade(leather,-.55);
 T(g,[[-.3,.34,.34],[.25,.31,.32],[.9,.37,.39],[1.5,.42,.44]],{n:8,cols:[leather,leather,dark]});           // shaft
 T(g,[[1.36,.47,.49],[1.46,.48,.5],[1.8,.51,.53]],{n:8,cols:[trim,cuff]});                                   // turned-down cuff
 T(g,[[.04,.35,.36],[.18,.35,.36]],{n:8,cols:[trim]});                                                        // ankle strap
 T(g,[[-.42,.3,.24,0,-.18],[.1,.37,.31,0,-.14],[.75,.36,.23,0,-.22],[1.25,.34,.19,0,-.26],[1.55,.2,.11,0,-.32]],{n:8,axis:'z',cols:[leather,leather,leather,dark]}); // foot
 T(g,[[-.47,.31,.08,0,-.47],[.1,.39,.08,0,-.47],[.75,.39,.08,0,-.47],[1.3,.37,.08,0,-.47],[1.62,.22,.07,0,-.45]],{n:8,axis:'z',cols:[sole]})}       // sole
export function buildBoots(leather,cuff,trim){
 const pair=new THREE.Group();
 for(const s of [-1,1])boot(grp(pair,s*.62,0,0),leather,cuff,trim);
 return pair}
export function buildHeldItem(hero,name){S={...hero};refs={orbs:[]};return item(name)}
function itemShaft(g,lo,hi,r=.6,col=WOOD){
 T(g,[[lo,r*.8,r*.8],[lo+.25,r,r],[hi-.3,r*.9,r*.9],[hi,r*.7,r*.7]],{n:6,cols:[shade(col,-.25),col,shade(col,-.12)]});
 for(const y of [-.7,0,.7])T(g,[[y-.1,r*1.04,r*1.04],[y+.1,r*1.04,r*1.04]],{n:6,cols:[LEATHER]})}
// Keep the blade's mesh position above the effect cutoff, without moving its vertices.
function itemBlade(g,rings,y=7){const m=T(g,rings,{n:4,metal:1,cols:[METAL,'#e8edf3',METAL,'#e8edf3']},0,y);m.geometry.translate(0,-y,0);return m}
function itemBand(g,y,r,col=GOLD){return T(g,[[y-.16,r*.92,r*.92],[y,r,r],[y+.16,r*.92,r*.92]],{n:8,metal:1,cols:[col]})}
// A Blockitem in the hero kit's own materials, its grip centred on the hand. The see-through effects (glow, shadow) are left off.
// shortcut: its effects stand still in the hand and on the ground; animate them if someone misses it
function blockItem(design){
 const {group}=buildItem({...design,fx:design.fx.filter(f=>f!=='glow'&&f!=='shadow')}),g=grp(new THREE.Group());
 group.children.filter(o=>o.isMesh).forEach(o=>{const m=o.material;
  if(!m.isMeshBasicMaterial){o.geometry=solid(o.geometry,'#'+m.color.getHexString());o.material=m.transparent?GEL:m.metalness?METALM:BASE;m.dispose()}
  o.position.y+=design.grip/2;g.add(o)});
 return g}
// The same item lying on the ground (a bottle stands), as [lit, glowing, see-through] geometries in squares.
export function itemOnGround(design){
 const g=blockItem(design),turn=new THREE.Group();turn.add(g);if(design.grip)g.rotation.x=-Math.PI/2;turn.scale.setScalar(.035);turn.updateMatrixWorld(true);
 const at=new THREE.Box3().setFromObject(turn),mid=at.getCenter(new THREE.Vector3()),back=new THREE.Matrix4().makeTranslation(-mid.x,-at.min.y+.01,-mid.z),meshes=[];
 g.traverse(o=>{if(o.isMesh)meshes.push(o)});const out=bake(meshes,o=>back.clone().multiply(o.matrixWorld));meshes.forEach(o=>o.geometry.dispose());return out}
function item(name){const g=new THREE.Group(),B='#e8edf3',dark=shade(LEATHER,-.35),iron=shade(METAL,-.3);
 switch(name){
 case'sword':{
  sph(g,.95,MM(GOLD),0,-2.1);
  T(g,[[-1.5,.58,.58],[-1.3,.65,.65],[1.3,.65,.65],[1.5,.58,.58]],{n:6,cols:[dark,LEATHER,dark]});
  for(const y of [-1.1,-.55,0,.55,1.1])T(g,[[y-.045,.67,.67],[y+.045,.67,.67]],{n:6,cols:[dark]});
  const guard=grp(g,0,2);guard.rotation.z=Math.PI/2;
  T(guard,[[-2.5,.38,.6],[-2.15,.55,.8],[-.7,.42,.65],[0,.55,.8],[.7,.42,.65],[2.15,.55,.8],[2.5,.38,.6]],{n:4,metal:1,cols:[GOLD]});
  itemBlade(g,[[2.75,.95,.3],[3.25,.95,.3],[9.9,.84,.27],[11.2,.9475,.3],[12.1475,0,0]]);break}
 case'greatsword':{
  itemShaft(g,-3,2,.65,LEATHER);sph(g,1,MM(GOLD),0,-3.3);
  const guard=grp(g,0,2.4);guard.rotation.z=Math.PI/2;
  T(guard,[[-3.5,.25,.5],[-3,.55,.85],[-1,.4,.6],[0,.6,.85],[1,.4,.6],[3,.55,.85],[3.5,.25,.5]],{n:4,metal:1,cols:[GOLD]});
  itemBlade(g,[[3,1.25,.325],[4.2,1.25,.325],[14.8,1.05,.28],[16,1.2445,.325],[17.2445,0,0]],9.5);break}
 case'rapier':{
  itemShaft(g,-1.4,1.4,.45,LEATHER);sph(g,.7,MM(GOLD),0,-1.8);
  T(g,[[1.3,.48,.48],[1.5,1.78,1.69],[1.85,1.4,1.3],[2,.4,.4]],{n:8,metal:1,cols:[GOLD,iron,GOLD]});
  const knuckle=grp(g);T(knuckle,[[-1.3,.12,.14,.3,0],[-.8,.14,.14,1.2,0],[.6,.14,.14,1.5,0],[1.6,.12,.14,.5,0]],{n:4,metal:1,cols:[GOLD]});
  itemBlade(g,[[1.9,.275,.175],[2.8,.275,.175],[11.8,.2,.12],[12.7828,0,0]]);break}
 case'dagger':{
  itemShaft(g,-1.2,1,.5,LEATHER);
  // The guard's vertices stay at y=1.5; only the blade has a mesh origin above y=1.
  const guard=T(g,[[-1.5,.18,.35],[-1.1,.4,.6],[0,.32,.5],[1.1,.4,.6],[1.5,.18,.35]],{n:4,metal:1,cols:[GOLD]});guard.rotation.z=Math.PI/2;guard.geometry.translate(1.5,0,0);
  itemBlade(g,[[1.85,.65,.225],[2.4,.65,.225],[5.7,.5,.17],[6.5505,0,0]],3.9);break}
 case'axe':{
  itemShaft(g,-2.5,11.5);itemBand(g,9.7,.7,iron);
  T(g,[[7.5,.18,.08,4.4,0],[8.2,1.6,.22,3.2,0],[10,2.1,.45,2.8,0],[11.6,1.6,.22,3.2,0],[12.6,.15,.05,4.4,0]],{n:4,metal:1,cols:[B,METAL,METAL,B]});
  T(g,[[-2.4,0,0],[-1.1,.6,.5],[.3,.65,.55]],{n:4,metal:1,cols:[B,iron]},0,10).rotation.z=-Math.PI/2;break}
 case'mace':{
  itemShaft(g,-2,7,.6);itemBand(g,6.7,.8);
  T(g,[[6.3,.6,.6],[7,1.35,1.35],[10,1.35,1.35],[10.9,.6,.6],[11.8,0,0]],{n:6,metal:1,cols:[iron,METAL,METAL,B]});
  for(let i=0;i<4;i++){const f=grp(g,0,8.6);f.rotation.y=i*Math.PI/2;T(f,[[-1.7,.18,.4,0,1],[-.8,.22,1.1,0,2.1],[.8,.22,1.1,0,2.1],[1.7,.14,.4,0,1]],{n:4,metal:1,cols:[iron,B,METAL]})}break}
 case'hammer':case'maul':{
  const maul=name==='maul',r=maul?2.6:1.8,h=maul?2.6:3.25,y=maul?12.4:11.5;
  itemShaft(g,maul?-3.5:-3,maul?12.5:12,.65);
  const head=grp(g,0,y);head.rotation.z=Math.PI/2;
  T(head,[[-h,r*.82,r*.82],[-h+.35,r,r],[h-.35,r,r],[h,r*.82,r*.82]],{n:8,metal:1,cols:[B,iron,METAL]});
  T(g,[[y-.5,r+.2,r+.2],[y+.5,r+.2,r+.2]],{n:8,metal:1,cols:[GOLD]});break}
 case'flail':{
  itemShaft(g,-2,5,.6);itemBand(g,4.8,.65);
  for(let i=0;i<4;i++){const l=add(g,new THREE.TorusGeometry(.48,.14,4,6),MM(METAL),i*.7,5.3+i*.94);l.rotation.y=i%2*Math.PI/2;l.rotation.z=-.45}
  sph(g,1.7,MM(iron),3,9.4);
  for(const [x,y,z] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const s=cone(g,.45,1.2,MM(B),3+x*1.9,9.4+y*1.9,z*.9,4);s.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(x,y,z))}break}
 case'club':
  T(g,[[-1.5,.45,.5],[-1,.6,.55],[2,.7,.65],[5,1.1,1],[8.5,1.65,1.7],[10,1.5,1.5],[10.5,1.1,1.2]],{n:7,cols:[dark,WOOD,WOOD,shade(WOOD,-.1),WOOD,shade(WOOD,-.3)]});
  for(const [x,y,z] of [[1.4,8,0],[-1.2,9,.6],[0,7,-1.4]])T(g,[[y-.5,.4,.35,x,z],[y,.5,.45,x,z],[y+.5,.15,.2,x,z]],{n:5,cols:[shade(WOOD,-.3),WOOD]});
  for(const y of [-.6,0,.6])itemBand(g,y,.62,iron);break;
 case'spear':case'trident':{
  itemShaft(g,-9.5,15.5,.5);itemBand(g,15.5,name==='spear'?.75:.6);
  if(name==='spear')itemBlade(g,[[15.8,.45,.4],[17.4,1.2,1.2],[19.2,.65,.65],[20.9,0,0]],18.4);
  else{T(g,[[14.9,.5,.4],[15.8,2.5,.4],[16.3,2.5,.35]],{n:4,metal:1,cols:[GOLD]});for(const x of [-2.2,0,2.2])itemBlade(g,[[15.8,.4,.4,x,0],[17.2,.6,.6,x,0],[x?19.8:21.2,0,0,x,0]],18)}break}
 case'scythe':
  itemShaft(g,-9,15,.55,'#3a2a20');itemBand(g,15,.8,METAL);
  itemBlade(g,[[13,.2,.12,.2,0],[14.7,1,.25,-.4,0],[16.1,1.7,.25,-2.4,0],[16.35,1.6,.2,-5.1,0],[15.5,.9,.12,-7.2,0],[14.2,0,0,-8.55,0]],14);break;
 case'halberd':
  itemShaft(g,-9.5,16,.5);itemBand(g,14.5,.6);
  itemBlade(g,[[12.5,.2,.08,3.8,0],[13.3,1.6,.25,2.55,0],[15.6,1.7,.35,2.4,0],[16.5,.1,.05,3.8,0]],14.5);
  itemBlade(g,[[16,.4,.4],[17.5,.6,.6],[20.5,0,0]],18.5);break;
 case'glaive':
  itemShaft(g,-9.5,15,.5);itemBand(g,14.5,.55);
  itemBlade(g,[[14.2,.4,.3],[15.6,.7,.35,.25,0],[19,.9,.75,.8,0],[21.8,.55,.2,.65,0],[23.6,0,0,.2,0]],18);break;
 case'pike':
  itemShaft(g,-9,23,.48);itemBand(g,22.8,.5,iron);
  itemBlade(g,[[23,.4,.4],[23.7,.9,.9],[26.4,0,0]],24.7);break;
 case'lance':
  itemShaft(g,-9,3,.5);T(g,[[3,.7,.7],[4,1.25,1.25],[10,1,1],[19,.45,.45]],{n:8,cols:[WOOD,WOOD,shade(WOOD,-.2)]});
  T(g,[[2.75,.8,.8],[3,2.2,2.2],[3.25,2.2,2.2]],{n:8,metal:1,cols:[iron,METAL]});
  itemBlade(g,[[19,1.5,1.5],[20,1.25,1.25],[25,0,0]],22);break;
 case'scimitar':{
  itemShaft(g,-1.5,1.5,.6,LEATHER);sph(g,.8,MM(GOLD),0,-2);
  const guard=grp(g,0,2);guard.rotation.z=Math.PI/2;T(guard,[[-2,.2,.35],[-1.5,.5,.75],[0,.35,.6],[1.5,.5,.75],[2,.2,.35]],{n:4,metal:1,cols:[GOLD]});
  itemBlade(g,[[3,.45,.23,.55,0],[4.6,.65,.27,.3,0],[7,.9,.25,-.5,0],[9,1,.2,-2.1,0],[10.18,0,0,-4.12,0]]);break}
 case'sickle':
  itemShaft(g,-2,4,.55);itemBand(g,3.8,.55,iron);
  itemBlade(g,[[4,.35,.2],[6,.55,.22,-.25,0],[8,.7,.2,-1.2,0],[8.998,.6,.15,-3,0],[8,.45,.12,-4.6,0],[6.2,0,0,-5.43,0]],6);break;
 case'staff':
  T(g,[[-9,.55,.6],[-8.5,.8,.8],[-2,.7,.7],[7,.65,.7],[13,.8,.75],[15,.65,.6]],{n:7,cols:[shade(WOOD,-.3),WOOD,WOOD,shade(WOOD,-.12),WOOD]});
  itemBand(g,13.8,.85);itemBand(g,-7.5,.8,iron);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;T(g,[[14,.3,.3,Math.cos(a)*.5,Math.sin(a)*.5],[15.5,.4,.4,Math.cos(a)*1.5,Math.sin(a)*1.5],[17.6,.12,.12,Math.cos(a)*1.4,Math.sin(a)*1.4]],{n:5,cols:[WOOD,shade(WOOD,-.25)]})}
  addGlow(add(g,new THREE.IcosahedronGeometry(1.6),glow(S.trim),0,16.8),S.trim,7);break;
 case'rod':
  itemShaft(g,-3,8,.6,'#2a2030');itemBand(g,-2.5,.62);T(g,[[7.5,1,1],[8,1.5,1.5],[8.5,1.15,1.15]],{n:6,metal:1,cols:[iron,GOLD]});
  addGlow(add(g,new THREE.OctahedronGeometry(1.6),glow(S.trim),0,9.8),S.trim,7);break;
 case'wand':
  T(g,[[-1.25,.3,.3],[-.9,.38,.38],[1,.3,.3],[4.8,.22,.22],[5.4,.3,.3]],{n:5,cols:[dark,'#3a2430','#3a2430',GOLD]});itemBand(g,-.6,.38);
  addGlow(add(g,new THREE.OctahedronGeometry(.7),glow(S.trim),0,5.8),S.trim,4);break;
 case'bow':{
  const b=grp(g);T(b,[[-6.9,.12,.12,0,-4.5],[-7.45,.18,.2,0,-4],[-6.5,.3,.35,0,-3.6],[-4,.4,.55,0,-.6],[-1.3,.5,.65,0,1.4],[1.3,.5,.65,0,1.4],[4,.4,.55,0,-.6],[6.5,.3,.35,0,-3.6],[7.45,.18,.2,0,-4],[6.9,.12,.12,0,-4.5]],{n:6,cols:[B,WOOD,WOOD,WOOD,LEATHER,WOOD,WOOD,WOOD,B]});
  cyl(g,.12,.12,13.8,'#efe6d0',0,0,-4.5,4);
  for(const y of [-.8,0,.8])T(b,[[y-.09,.8,.8,0,1.4],[y+.09,.8,.8,0,1.4]],{n:6,cols:[dark]});break}
 case'crossbow':{
  T(g,[[-2,.45,.45],[-1.5,.65,.65],[2,.55,.55],[6.7,.45,.4],[7,.3,.3]],{n:4,cols:[dark,WOOD,WOOD,iron]});
  const limbs=grp(g,0,2.6);limbs.rotation.z=Math.PI/2;
  T(limbs,[[-4.14,.15,.18,2.6,0],[-3,.3,.35,1.3,0],[0,.4,.45,0,0],[3,.3,.35,1.3,0],[4.14,.15,.18,2.6,0]],{n:4,metal:1,cols:[METAL,iron,iron,METAL]});
  cyl(g,.12,.12,8.28,'#efe6d0',0,5.2,0,4).rotation.z=Math.PI/2;
  T(g,[[.5,.18,.12],[6.9,.18,.12]],{n:4,metal:1,cols:[METAL]},0,0,.5);cone(g,.15,.5,MM(B),0,7,.5,4);break}
 case'shield':case'buckler':{
  const buck=name==='buckler',r=buck?3:5.2,s=grp(g);s.rotation.z=-Math.PI/2;
  T(s,[[buck?-.45:-.65,r*.88,r*.88],[-.25,r,r],[.35,r,r],[.55,r*.87,r*.87]],{n:8,metal:1,cols:[iron,METAL,METAL]});
  T(s,[[.35,r*.85,r*.85],[.62,r*.82,r*.82],[.85,r*.3,r*.3]],{n:8,metal:buck?1:0,cols:[buck?METAL:S.style==='plate'?S.top:S.trim]});
  sph(g,buck?1.2:1.5,MM(GOLD),buck?.7:.6,0,0,buck?.7:.6,1,1);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;sph(g,.16,MM(GOLD),.48,Math.sin(a)*r*.91,Math.cos(a)*r*.91)}break}
 case'towershield':{
  const outline=[[-6.55,.2,2.3],[-5.6,.5,3.85],[5.6,.5,3.85],[6.55,.2,3]];
  T(g,outline,{n:4,metal:1,cols:[METAL]});
  T(g,[[-6,.18,2.2],[-5.2,.3,3.5],[5.2,.3,3.5],[6,.18,2.8]],{n:4,cols:[S.top]},.45);
  T(g,[[-5.5,.1,.15],[5.5,.1,.15]],{n:4,metal:1,cols:[GOLD]},.8);
  sph(g,1.4,MM(GOLD),.8,0,0,.6,1,1);break}
 case'book':{
  for(const x of [-.95,.9])T(g,[[-2.3,.1,1.7],[-2.1,.15,1.85],[2.1,.15,1.85],[2.3,.1,1.7]],{n:4,cols:['#5a2238']},x);
  box(g,1.6,4.2,3.5,'#efe6d0',-.15);
  for(const y of [-1.4,-.7,0,.7,1.4])box(g,1.62,.035,3.51,'#c9bea5',-.15,y);
  T(g,[[-2.3,.95,.25],[2.3,.95,.25]],{n:6,cols:['#5a2238']},0,0,-1.6);
  box(g,2.1,.5,.85,MM(GOLD));sph(g,.4,MM(GOLD),1,0,0,.2,1,1);break}
 case'orb':{
  const orb=addGlow(add(g,new THREE.IcosahedronGeometry(1.8),glow(S.trim)),S.trim,9);refs.orbs.push(orb);
  for(const a of [-.65,.65]){const ring=add(orb,new THREE.TorusGeometry(1.68,.1,4,8),MM(GOLD));ring.rotation.x=a;ring.rotation.y=.5}
  break}
 case'torch':
  itemShaft(g,-2,6,.55);T(g,[[5.8,.7,.7],[6,.9,.9],[7,.9,.9]],{n:6,cols:['#2a2020',iron]});
  add(g,tube([[6.9,.6,.6],[8.1,1.1,1.1,.1,0],[9.4,.65,.5,-.2,0],[10.3,0,0,.4,0]],{n:5,cols:['#ff8a1e']}),glow('#ff8a1e'));
  addGlow(add(g,tube([[-1.1,.4,.4],[-.3,.6,.5],[1.1,0,0,-.2,0]],{n:4}),glow('#ffd95a'),0,8.3,.4),'#ff9a30',8);break;
 case'lantern':{
  add(g,new THREE.TorusGeometry(1,.2,4,8),MM(METAL),0,.2);
  T(g,[[-5.3,1.15,1.15],[-5,1.5,1.5],[-4.7,1.3,1.3]],{n:4,metal:1,cols:[iron,METAL]});
  T(g,[[-1.3,1.5,1.5],[-1,1.5,1.5],[-.7,.75,.75]],{n:4,metal:1,cols:[METAL,iron]});
  for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]])T(g,[[-4.8,.14,.14,x,z],[-1.2,.14,.14,x,z]],{n:4,metal:1,cols:[METAL]});
  const light=T(g,[[-1.6,.75,.75],[-.8,1,1],[1.6,.75,.75]],{n:4,cols:['#ffd36a']},0,-3);light.material=glow('#ffd36a');addGlow(light,'#ffb347',8);break}
 case'potion':
  add(g,tube([[-1.1,.5,.5],[-.7,1.2,1.2],[.4,1.5,1.5],[1.5,.9,.9],[1.6,.5,.5]],{n:8}),glow(S.trim));
  T(g,[[1.5,.5,.5],[2.6,.55,.55],[2.8,.65,.65]],{n:6,cols:['#cfe8f0']});
  T(g,[[2.85,.55,.55],[3.4,.65,.65],[3.55,.5,.5]],{n:6,cols:[WOOD,shade(WOOD,-.25)]});itemBand(g,2.7,.6);
  box(g,.9,.9,.08,'#efe6d0',0,.3,1.4).rotation.z=.2;break;
 case'tankard':{
  T(g,[[-.8,1.15,1.15],[-.5,1.3,1.3],[2.5,1.5,1.5],[2.8,1.4,1.4]],{n:8,cols:[shade(WOOD,-.3),WOOD,shade(WOOD,-.2)]});
  itemBand(g,.2,1.65,METAL);itemBand(g,2.2,1.65,METAL);
  sph(g,1.4,'#f4ecd8',0,2.9,0,1,.42,1);
  T(g,[[.1,.2,.22,1.3,0],[.4,.24,.24,2.65,0],[2,.24,.24,2.65,0],[2.3,.2,.22,1.4,0]],{n:4,metal:1,cols:[METAL]});break}
 case'skull':
  T(g,[[.1,.7,.8,0,.25],[.7,1.3,1.35],[1.8,1.7,1.7],[2.7,1.25,1.25],[3.015,.5,.6]],{n:8,cols:[shade(BONE,-.15),BONE,BONE,shade(BONE,-.1)]});
  for(const x of [-.6,.6]){sph(g,.6,shade(BONE,-.7),x,1.5,1.32,1,1,.4);sph(g,.24,glow(S.trim),x,1.5,1.5,1,1,.4)}
  cone(g,.3,.6,shade(BONE,-.7),0,.8,1.4,3).rotation.z=Math.PI;
  for(const x of [-.65,-.22,.22,.65])T(g,[[-.4,.16,.25,x,.6],[.35,.2,.35,x,.6]],{n:4,cols:[BONE]});break;
 case'banner':{
  itemShaft(g,-9.5,17.5,.45);cone(g,.7,1.8,MM(GOLD),0,18.3,0,4);
  const cross=grp(g,3.4,16.8);cross.rotation.z=Math.PI/2;T(cross,[[-3.7,.2,.2],[-3.4,.25,.25],[3.4,.25,.25],[3.7,.2,.2]],{n:6,metal:1,cols:[GOLD]});
  const cloth=grp(g,3.5,0);T(cloth,[[8.4,2.8,.1],[9,3.2,.17],[10,3.2,.12,0,.12],[13,3.2,.2,0,-.05],[16.4,3.2,.15]],{n:4,cols:[S.trim,S.top,S.top,S.top]});
  add(cloth,new THREE.OctahedronGeometry(1.5),S.trim,0,13.4,.22).scale.z=.18;break}
 case'lute':{
  T(g,[[-3.3,.3,.25],[-2.7,1.8,1],[-1,2.85,1.35],[1.2,2.4,1.15],[2.4,1.15,.7],[3.3,.55,.45]],{n:8,cols:[shade(WOOD,-.2),'#b07a3a','#b07a3a',WOOD,WOOD]});
  cyl(g,.8,.8,.15,'#2a1a10',0,.6,1.25,8).rotation.x=Math.PI/2;
  T(g,[[3,.5,.4],[10.9,.5,.4],[11.5,1,.5],[13.2,.65,.35]],{n:4,cols:[WOOD,shade(WOOD,-.2),shade(WOOD,-.2)]});
  box(g,1.7,.3,.2,dark,0,-1.6,1.25);
  for(const x of [-.3,-.1,.1,.3])box(g,.035,13.6,.035,'#efe6d0',x,5.3,1.28);
  for(const y of [11.5,12.3])for(const s of [-1,1])sph(g,.22,MM(GOLD),s*.9,y);break}
 }return g}

export function buildHero(hero){
 S={...Object.fromEntries([...Object.entries(PARTS).map(([k,v])=>[k,v[0]]),...Object.keys(SLIDERS).map(k=>[k,1])]),...hero};const model=new THREE.Group();refs={orbs:[],fwd:[false,false],capeSegs:[]};jr=rng(hash(S.race+S.cls+S.skin+S.top));
 const thrall=refs.thrall=S.alt==='thrall'; // an alternate of any hero: drained skin, blank violet eyes, slack stance
 if(thrall)Object.assign(S,{skin:mix(S.skin,'#8b86a8',.45),eyeGlow:'#d9b8ff',eyeDark:'#2a0f45'});
 const shroom=S.race==='Mushroomkin',stalk=shroom&&S.style==='bare';
 const lean=shroom&&S.hat==='toadstool';
 if(shroom&&!lean)Object.assign(S,{legLen:S.legLen*.55,armLen:S.armLen*.78,thick:S.thick*1.2,build:S.build*1.2});
 if(lean)Object.assign(S,{thick:S.thick*1.35,build:S.build*1.08});
 if(stalk)S.bot=shade(S.skin,-.08);
 const R=RACES[S.race],[rsc,rlk]=SCALE[S.barkSkin?'Human':S.race],sc=rsc*S.height*(S.barkSkin?2:1),lk=rlk*S.legLen,st=S.style,sk=S.head==='skull'?BONE:S.skin,w=(R.w||1)*S.build,dw=(.5+.5*w)*DEEP,hk=(R.head||1)*(rsc<.8?1.12:1)*S.headSize*HEAD,hc=S.hairC,top=S.top,bot=S.bot,trim=S.trim,al=S.armLen,flesh=S.skin;
 const pick=(chosen,own)=>chosen==='race'?own:chosen,ears=pick(S.ears,R.ears),has=v=>v==='none'?undefined:v,horns=has(pick(S.horns,R.horns)),tail=has(pick(S.tail,R.tail)),shoulders=S.shoulders==='auto'?{plate:'plate',leather:'pad',studded:'pad',hide:'fur',scale:'pad',bare:'tuft'}[st]||'none':S.shoulders;
 const metal=st==='plate',bare=st==='bare',chain=st==='chain',hide=st==='hide',leathery=st==='leather'||st==='studded',covered=['hood','helm','horned','bandana'].includes(S.hat),gold=trim===METAL?GOLD:trim;
 const shirt=bare?flesh:metal?METAL:chain?shade(METAL,-.28):hide?FUR:top,bootC=stalk?shade(flesh,-.16):metal?shade(METAL,-.3):'#3a2a20',beltC=stalk?flesh:st==='robe'?trim:'#3a2618';
 const fem=S.sex==='female',B=S.torso==='heroic'&&heroTorso(S.race,fem),thighL=4.4*lk,shinL=4.65*lk,hipY=thighL+shinL+.55,shY=hipY+4.6,shX=1.86*w*(B?B.shoulder:({broad:1.16,slim:.9}[S.torso]||1)*(fem?.9:1)),wa=w*1.24*S.thick*({muscular:1.35,bone:.6}[S.arms]||1)*(B?B.arm:fem?.86:1),wl=w*1.16*S.thick*(S.legs==='bone'?.55:1)*(B?B.leg:fem?.94:1);
 // torso shapes widen or narrow the rings by height
 const shaped=rings=>rings.map(([y,rx,rz,ox=0,oz=0])=>{if(B)return[y,rx*B.x(y),rz*B.z(y),ox,oz+B.push(y)];const [a,b]=y>5?[1,1]:S.torso==='slim'?[.84,.86]:S.torso==='broad'&&y>=2.4?[1.22,1.08]:S.torso==='belly'&&y>=0&&y<3?[1.15,1.5]:[1,1];const [c,d]=!fem||y>5?[1,1]:y<1?[1.06,1.02]:y<3?[.84,.9]:[.92,1.06];return[y,rx*a*c,rz*b*d,ox,oz+(b>1.4?.2:0)]});
 const deep=y=>B?B.z(y)+B.push(y)/(.9*dw):{belly:1.45,broad:1.1,slim:.88}[S.torso]||1; // how far the front sticks out, for things pinned to it
 const legC=S.legs==='bone'?BONE:S.legs==='metal'?METAL:bot;
 // torso, coloured in bands: pants / belt / shirt / collar  (slim, reference proportions)
 T(model,shaped([[-.45,.86*w,.68*dw],[.3,1.42*w,.84*dw,0,-.05],[1.0,1.3*w,.8*dw],[1.4,1.24*w,.78*dw],[2.6,1.44*w,.88*dw,0,.08],[3.8,1.7*w,.96*dw,0,.12],[4.6,1.78*w,.88*dw,0,.04],[5.25,.46,.44]]),
  {n:7,cols:[bot,bot,beltC,shirt,shirt,shirt,bare?flesh:metal?METAL:trim]},0,hipY,0);
 const horse=S.legs==='centaur',spider=S.legs==='spider',wide=horse||spider; // no long skirts over a wide body
 const ring=(rings,c,o={})=>T(model,shaped(rings),{n:7,dbl:1,cols:[c],cap0:false,cap1:false,...o},0,hipY,0);
 if(stalk){}else if(!bare){ring([[.98,1.35*w,.85*dw],[1.42,1.29*w,.82*dw]],beltC);const z=.88*dw*deep(1.2);box(model,.62,.52,.1,MM(gold),0,hipY+1.2,z);box(model,.34,.28,.06,beltC,0,hipY+1.2,z+.05);box(model,.3,.07,.05,MM(gold),.05,hipY+1.2,z+.09);
  if(!metal)ring([[4.82,1.38*w,.78*dw,0,.04],[5.12,.82*w,.6*dw,0,.02]],trim)}
 else box(model,.4,.36,.1,MM(GOLD),0,hipY+1.2,.84*dw*deep(1.2));
 // animal legs keep the same hip and knee joints, so every pose still works
 const animalLeg=(x,z,s,kind)=>{const hip=grp(model,x,hipY,z),bird=kind==='talons',paw=kind==='paws',fur=kind==='goat'||kind==='centaur'||kind==='front'?hc:bird?(shroom?shade(sk,-.15):'#d9a03a'):sk,ld=dw*S.thick*(B?B.leg:1),t=bird&&!shroom?.72:1;
  const bend=kind==='front'?0:1;
  T(hip,[[.3,.68*wl,.7*ld],[0,.78*wl,.82*ld],[-1.8*lk,.7*wl*t,.78*ld*t,0,.25],[-thighL,.34*wl*t,.36*ld*t,0,.55]],{n:6,cols:[shroom&&bird?S.bot:bird?sk:fur]});
  const knee=grp(hip,0,-thighL,0);
  T(knee,[[0,.34*wl*t,.36*ld*t,0,.55],[-.55*shinL,.23*wl*t,.25*ld*t,0,-.7*bend],[-.66*shinL,.26*wl*t,.28*ld*t,0,-.75*bend],[-shinL+.1,.2*wl*t,.22*ld*t,0,-.05]],{n:6,cols:[fur]});
  const ank=grp(knee,0,-shinL,0);
  if(paw){T(ank,[[-.4,.36*wl,.26,0,-.22],[.45,.5*wl,.32,0,-.22],[1.15,.4*wl,.2,0,-.34]],{n:6,axis:'z',cols:[fur]});[-.26,0,.26].forEach(c=>cone(ank,.09,.5,'#2a2020',c*wl,-.38,1.25,3).rotation.x=Math.PI/2)}
  else if(bird){[-.55,0,.55].forEach(a=>{const g=grp(ank,0,-.3,0);g.rotation.y=a;cone(g,.16,1.5,fur,0,0,.75,4).rotation.x=Math.PI/2;cone(g,.09,.4,'#3a2a20',0,-.05,1.6,3).rotation.x=Math.PI/2});cone(ank,.13,.9,fur,0,-.3,-.45,4).rotation.x=-Math.PI/2}
  else cyl(ank,.3*wl,.52*wl,.85,'#2a1e18',0,-.13,.05,6);
  return{hip,knee,s}};
 refs.back=refs.spider=null;
 if(horse){const y=hipY-.35;T(model,[[1.1,.95*w,.95],[.2,1.5*w,1.45],[-2.4,1.38*w,1.3],[-5,1.55*w,1.5],[-6.8,1.1*w,1.15],[-7.3,.5*w,.6]],{n:8,axis:'z',cols:[hc]},0,y,0);
  refs.back=[-1,1].map(s=>animalLeg(s*.95*w,-5.6,s,'centaur'))}
 if(spider){const y=hipY-.5,shell='#3a3446',joint=mix(sk,'#2a2433',.3),limb=(p,x0,y0,x1,y1,r0,r1,c)=>{cyl(p,r1,r0,Math.hypot(x1-x0,y1-y0),c,(x0+x1)/2,(y0+y1)/2,0,6).rotation.z=Math.atan2(x0-x1,y1-y0)};
  T(model,[[1.9,.7*w,.55],[.9,1.6*w,1.1],[-.9,1.7*w,1.15],[-2,.7*w,.6]],{n:8,axis:'z',cols:[shell]},0,y,0);
  T(model,[[-1.6,.6*w,.6],[-2.7,1.9*w,1.7],[-4.6,2.5*w,2.3],[-6.4,2*w,1.85],[-7.8,.5*w,.5]],{n:8,axis:'z',cols:[joint,shell,joint,shell]},0,y+.7,0);
  refs.spider=[-1,1].flatMap(s=>[.8,.28,-.28,-.8].map((a,i)=>{const hip=grp(model,s*1.2*w,y,1-i*.75),turn=-s*a,far=i%3?5.4:6.2;hip.rotation.y=turn;
   limb(hip,0,0,s*2.7,2.1,.55,.42,joint);sph(hip,.55,joint,s*2.7,2.1,0);limb(hip,s*2.7,2.1,s*far,.35-y,.45,.16,shell);return{hip,s,turn,step:(i+(s>0?1:0))%2}}))}
 const fish=S.legs==='fish',fc=mix(sk,'#2e7a8a',.6); // a tail: the legs stay as empty joints so poses still work
 if(fish){T(model,[[.3,1.3*w,.85],[-2,1.18*w,.8],[-4.5,.85*w,.6],[-hipY+1.4,.38*w,.32]],{n:8,cols:[fc]},0,hipY,0);
  const fin=grp(model,0,1.0,-.2);[-1,1].forEach(s=>{const f=cone(fin,1.1,4,shade(fc,.1),s*1.8,0,0,4);f.rotation.z=-s*1.2;f.scale.z=.25})}
 refs.legs=fish||spider?[-1,1].map(s=>{const hip=grp(model,s*.76*w,hipY,0);return{hip,knee:grp(hip,0,-thighL,0),s}}):['goat','paws','talons','centaur'].includes(S.legs)?[-1,1].map(s=>animalLeg(s*(horse?.9*w:.76*w*(B?B.hip:1)),horse?-.2:0,s,horse?'front':S.legs)):[-1,1].map(s=>{const hip=grp(model,s*.76*w*(B?B.hip:1),hipY,0);
  const ld=dw*S.thick*(S.legs==='bone'?.55:1)*(B?B.leg:1),peg=S.legs==='peg'&&s>0,plain=S.legs==='normal'||S.legs==='peg',lm=S.legs==='metal'?1:0;
  T(hip,[[.3,.68*wl,.7*ld],[0,.74*wl,.74*ld],[-1.5*lk,.66*wl,.68*ld,0,.04],[-3.6*lk,.45*wl,.48*ld],[-thighL,.42*wl,.44*ld]],{n:6,metal:lm,cols:[legC]});
  const knee=grp(hip,0,-thighL,0);
  if(!plain&&S.legs!=='hooves')sph(knee,.5*wl+.12,lm?MM(GOLD):BONE);
  if(peg){cyl(knee,.5*wl,.55*wl,.7,LEATHER,0,-.2,0,7);cyl(knee,.34,.18,shinL+.1,WOOD,0,-shinL/2-.45,0,6);return{hip,knee,s}}
  T(knee,[[.12,.42*wl,.44*ld],[-1.0*lk,.47*wl,.52*ld,0,-.08],[-2.9*lk,.33*wl,.35*ld],[-3.05*lk,.37*wl,.39*ld],[-shinL,.28*wl,.3*ld]],{n:6,metal:lm,cols:plain?[bot,bot,bootC,bootC]:[legC]});
  if(metal&&plain)T(knee,[[.25,.5*wl,.56*dw,0,.03],[-1.0*lk,.54*wl,.6*dw,0,-.05],[-2.8*lk,.4*wl,.44*dw]],{n:6,metal:1,cols:[METAL]});
  const ank=grp(knee,0,-shinL,0);
  if(S.legs==='hooves')cyl(ank,.34*wl,.55*wl,.8,'#2a1e18',0,-.15,.1,6);
  else if(S.boots==='leather'&&plain)boot(grp(ank)),ank.scale.set(wl,1,wl);
  else T(ank,[[-.35,.28*wl,.24,0,-.2],[.25,.32*wl,.27,0,-.24],[1.0,.3*wl,.18,0,-.33],[1.4,.2*wl,.11,0,-.38]],{n:6,axis:'z',metal:lm,cols:[plain?bootC:legC]});
  return{hip,knee,s}});
 if(!wide&&!stalk&&(st==='cloth'||leathery||bare||hide||chain||st==='scale')){const L=bare?-1.1:st==='cloth'?-1.9:hide?-1.6:chain?-1.5:-1.0;T(model,shaped([[1.4,1.28*w,.82*dw],[.4,1.5*w,.95*dw],[L,1.66*w,1.04*dw]]),{n:7,dbl:1,cols:[bare?'#8a6a4a':hide?FUR:chain?shade(METAL,-.28):top],cap0:false,cap1:false},0,hipY,0);const up=.28/(.4-L);ring([[L+.28,(1.66-.16*up)*w*1.015,(1.04-.09*up)*dw*1.015],[L-.03,1.69*w,1.06*dw]],bare?'#6b4a2e':hide?shade(FUR,-.25):chain?shade(METAL,-.4):trim)}
 if(st==='coat'&&!wide){T(model,shaped([[4.7,1.84*w,.98*dw],[3.8,1.8*w,1.04*dw,0,.1],[1.4,1.36*w,.88*dw],[0,1.6*w,1.0*dw],[-thighL+.3,1.95*w,1.18*dw]]),{n:9,dbl:1,cols:[top],cap0:false,cap1:false},0,hipY,0);
  [-1,1].forEach(s=>{box(model,.34,3.6,.16,trim,s*.5,hipY+3.1,1.12*dw*deep(3.1)).rotation.z=-s*.2;for(let k=0;k<3;k++)sph(model,.15,MM(GOLD),s*.28,hipY+1.9+k*.55,1.07*dw*deep(1.9+k*.55))});ring([[-thighL+.68,1.9*w,1.15*dw],[-thighL+.27,1.98*w,1.21*dw]],trim)}
 if(st==='studded')for(let row=0;row<4;row++)for(let k=-2;k<=2;k++)sph(model,.14,MM(METAL),k*.52*w+(row%2)*.2,hipY+1.9+row*.65,(1.07-Math.abs(k)*.11)*dw*deep(1.9+row*.65));
 if(st==='scale')for(let row=0;row<5;row++)for(let k=-2;k<=2;k++){const sf=cone(model,.36*w,.75,MM(row%2?trim:shade(trim,-.25)),(k+(row%2?.25:-.25))*.55*w,hipY+1.7+row*.6,(1.05-Math.abs(k)*.12)*dw*deep(1.7+row*.6),4);sf.rotation.x=Math.PI;sf.scale.z=.3}
 if(chain){for(let k=0;k<9;k++){const y=1.6+k*.38,r=y<2.6?1.36:y<3.8?1.64:1.8;T(model,shaped([[y,r*w*1.03,.96*dw,0,.07],[y+.13,r*w*1.03,.96*dw,0,.07]]),{n:7,metal:1,cols:[METAL],cap0:false,cap1:false},0,hipY,0)}box(model,1.9*w,.5,.14,top,0,hipY+1.3,1.02*dw*deep(1.3))}
 if(hide&&!wide)for(let k=0;k<14;k++){const a=k/14*Math.PI*2;cone(model,.34,1,k%2?FUR:shade(FUR,-.2),Math.sin(a)*1.55*w,hipY-1.5,Math.cos(a)*1.0*dw*deep(-1.5),3).rotation.x=Math.PI}
 if(st==='robe'&&!wide)T(model,(B?shaped:r=>r)([[1.4,1.28*w,.82*dw],[0,1.55*w,.98*dw],[-hipY*.5,1.7*w,1.08*dw],[-hipY+.9,1.95*w,1.22*dw],[-hipY+.35,2.0*w,1.26*dw]]),{n:8,dbl:1,cols:[top,top,top,trim],cap0:false,cap1:false},0,hipY,0);
 if(metal){ring([[1.2,1.36*w,.87*dw],[1.55,1.38*w,.89*dw,0,.02]],gold,{metal:1});ring([[4.85,1.6*w,.86*dw,0,.04],[5.22,.7,.6]],gold,{metal:1});T(model,shaped([[1.25,1.32*w,.84*dw],[2.6,1.5*w,.96*dw,0,.08],[3.8,1.78*w,1.05*dw,0,.12],[4.6,1.86*w,.96*dw,0,.04],[5.2,.66,.56]]),{n:7,metal:1,cols:[METAL]},0,hipY,0);
  if(!wide){box(model,1.36*w,3.2,.1,top,0,hipY-.3,.95*dw*deep(-.3));box(model,.3,3.2,.12,gold,0,hipY-.3,.96*dw*deep(-.3));box(model,1.42*w,.24,.14,gold,0,hipY-1.85,.96*dw*deep(-.3))}}
 if((leathery||bare)&&!stalk){const sp=box(model,.32,4.9,.1,bare?top:trim,0,hipY+3.0,1.1*dw*deep(3));sp.rotation.z=.66}
 if(st==='cloth'||leathery)box(model,.55,.65,.35,LEATHER,.95*w,hipY+1.0,.72*dw*deep(1)).rotation.y=-.4;
 // bone and metal arms replace sleeves, armour and hands; bare skin shows on muscular and clawed arms
 const own={bone:BONE,metal:METAL}[S.arms],skinArm=bare||hide||S.arms==='muscular'||S.arms==='claws',am=S.arms==='metal'?1:0;
 const sleeve=own||(skinArm?flesh:metal?METAL:chain?shade(METAL,-.28):top),fore=own||(skinArm?flesh:sleeve),cuffC=own||(stalk?flesh:metal?METAL:skinArm?LEATHER:trim),handC=own||(metal?shade(METAL,-.1):flesh),armour=metal&&!own,ad=dw*S.thick*({muscular:1.35,bone:.6}[S.arms]||1);
 refs.arms=[-1,1].map(s=>{const big=!!S.barkArm&&s<0,al=S.armLen*(big?1.3:1),sh=grp(model,s*shX*(big?1.18:1),shY,0);
  T(sh,[[.22,.4*wa,.42*ad],[0,.44*wa,.44*ad],[-.5*al,.42*wa,.42*ad],[-1.8*al,.34*wa,.35*ad],[-2.9*al,.29*wa,.3*ad]],{n:6,metal:am,cols:[sleeve]});
  const el=grp(sh,0,-2.9*al,0);
  if(own)sph(el,.3*wa+.14,am?MM(GOLD):BONE);
  T(el,[[.08,.29*wa,.31*ad],[-.6*al,.33*wa,.32*ad],[-2.0*al,.24*wa,.26*ad],[-2.05*al,.27*wa,.29*ad],[-2.5*al,.22*wa,.24*ad]],{n:6,metal:am,cols:[fore,fore,cuffC,cuffC]});
  if(armour)T(el,[[-.3*al,.37*wa,.38*ad],[-2.3*al,.29*wa,.31*ad]],{n:6,metal:1,cols:[METAL]});
  const wr=grp(el,0,-2.5*al,0),hw=Math.max(wa,.9),palm=grp(wr);palm.scale.setScalar(HAND);
  if(S.gloves==='leather'&&!own){const g=grp(palm);g.rotation.set(Math.PI,-s*Math.PI/2,0);g.scale.set(hw,1,1.3*hw);glove(g,s)}
  else T(palm,[[.03,.2,.13],[-.35,.26*hw,.14],[-.8,.23*hw,.12],[-1.15,.12,.08]],{n:6,metal:armour||am?1:0,cols:[handC]});
  if(S.arms==='claws')[-.22,0,.22].forEach(x=>cone(palm,.09,.8,'#f1e8d4',x,-1.4,.08,3).rotation.x=Math.PI);
  const sw=Math.max(wa,.85);
  if(['plate','pauldrons','spikes'].includes(shoulders)){const plate=(y,x,r,h)=>T(sh,[[y,r*sw,r*.95*sw],[y+.14,r*1.02*sw,r*.97*sw],[y+h*.7,r*.78*sw,r*.76*sw],[y+h,r*.28*sw,r*.3*sw]],{n:8,metal:1,cols:[gold,METAL,shade(METAL,.12)]},s*x,0,0);
   plate(-.42,.14,.68,.62);plate(-.12,.08,.73,.82);sph(sh,.13*sw,MM(gold),s*.1,.3,.7*sw);
   if(shoulders==='spikes')[[.1,1.35,0],[.62,1.0,.35],[.62,1.0,-.35]].forEach(([x,y,z])=>{const g=grp(sh,s*x,y-.45,z);g.rotation.z=-s*x*.8;T(g,[[0,.22,.22],[.12,.22,.22]],{n:6,metal:1,cols:[gold]});cone(g,.17,.85,MM(METAL),0,.52,0,5)})}
  else if(shoulders==='pad')T(sh,[[-.12,.6*sw,.58*sw],[.02,.61*sw,.59*sw],[.3,.45*sw,.44*sw],[.44,.16*sw,.16*sw]],{n:8,cols:[shade(trim,-.3),trim,shade(trim,.1)]},s*.1,0,0);
  else if(shoulders==='fur'){sph(sh,.75*sw,FUR,s*.05,.2,0,1.25,.8,1.3);for(let k=0;k<5;k++)sph(sh,.34*sw,shade(FUR,k%2?.2:-.15),s*(.2+Math.cos(k*1.3)*.5),.45+Math.sin(k*2)*.15,Math.sin(k*1.3)*.7)}
  else if(shoulders==='tuft'&&s<0)sph(sh,.65*sw,'#e2d7c6',s*.06,.18,0,1.2,.8,1.2);
  if(big){const BARK='#9a6b3a',DARK='#5c3b1e',LEAF='#7cc043'; // a game effect, not a creator choice: one arm swells into bark
   T(sh,[[.35,.75*wa,.75*ad],[-.4*al,.95*wa,.95*ad],[-1.7*al,.78*wa,.8*ad],[-2.9*al,.72*wa,.74*ad]],{n:6,cols:[BARK,DARK,BARK]});
   T(el,[[.15,.8*wa,.82*ad],[-1.2*al,1.2*wa,1.2*ad],[-2.5*al,.9*wa,.92*ad]],{n:6,cols:[DARK,BARK]});
   T(wr,[[.15,.8,.7],[-.9,1.15,.95],[-1.8,.8,.7]],{n:6,cols:[BARK]});
   [-.6,0,.6].forEach(x=>cone(wr,.3,2.1,DARK,x,-2.5,.1,4).rotation.x=Math.PI);
   [[sh,-.3,.6],[sh,-1.9,-.5],[el,-.6,.6],[el,-1.8,-.55]].forEach(([p,y,z],k)=>{cone(p,.32,1.7,DARK,s*1.2,y*al,z,4).rotation.z=-s*(1.1+.2*(k%2));sph(p,.34,BARK,s*.8,(y-.5)*al,-z)});
   [[sh,.7,.2],[el,-.9,.95],[el,-2,-.9]].forEach(([p,y,z])=>{sph(p,.55,LEAF,s*.8,y,z,1,.35,.65).rotation.z=-s*.5})}
  return{sh,el,wr,hand:grp(wr,0,-.55*HAND,0),s}});
 // faceless faceted head (narrow egg, reference proportions)
 const neck=refs.neck=grp(model,0,hipY+5.15,0);
 const nk=B?B.neck:1;T(neck,[[-.25,.44*nk,.42*nk*DEEP],[.7,.37*nk,.38*nk*DEEP,0,.04]],{n:6,cols:[sk]});
 const shape=S.head,heroic=shape==='heroic'&&!shroom,beast=shape==='beast'||(R.snout&&shape!=='skull'&&shape!=='bird'&&!heroic),noFace=shape==='skull'||shape==='bird';
 const head=refs.head=grp(neck,0,shroom?.05:.62,0);head.scale.set(.82*hk,1.04*hk,.9*hk);if(shroom)head.scale.multiply(new THREE.Vector3(...(lean?[1.15,1.05,1.1]:[1.5,1.15,1.35])));
 const jaw=S.beard==='stubble'?mix(sk,hc,.35):sk;
 const heroC={skin:sk,shade:shade(sk,-.12),dark:shade(sk,-.62),lip:mix(sk,'#8a3a3a',fem?.55:.35),bone:'#efe2c4',horn:S.race==='Tiefling'?'#4a3238':'#d8c8a8',hair:S.hair==='bald'||covered?shade(sk,-.4):hc,inner:mix(sk,'#6a2a2a',.28),white:'#f4f0e8'};
 const longer=heroic&&SNOUTS[S.race]&&snout(SNOUTS[S.race]);
 if(shroom&&shape==='heroic')T(head,[[-.35,.6,.6],[.1,1.0,.98],[.7,1.13,1.06],[1.4,.98,.98],[2.0,.8,.8]],{n:10,cols:[shade(sk,-.1),sk,sk,sk]});
 else if(heroic)racePart(head,'head.'+S.race+(fem?'.f':''),heroC,longer||undefined,longer?mix(sk,'#f3dfb4',.38):undefined);
 else if(shape==='square')box(head,1.9,2.25,1.8,sk,0,1.15);
 else if(shape==='round')T(head,[[0,.6,.6,0,.2],[.35,1.0,.98,0,.05],[.85,1.15,1.08],[1.35,1.16,1.08],[1.85,1.0,.97],[2.3,.55,.55]],{n:8,cols:[jaw,jaw,sk]});
 else if(shape==='long')T(head,[[-.55,.34,.4,0,.42],[.1,.66,.74,0,.24],[.75,.86,.98,0,.08],[1.15,.92,1.04,0,.04],[1.8,.92,1.04],[2.4,.78,.9,0,-.05],[2.85,.36,.46,0,-.08]],{n:8,cols:[jaw,jaw,sk]});
 else if(shape==='skull'){T(head,[[.1,.4,.4,0,.45],[.5,.55,.6,0,.35],[.75,.9,.98,0,.08],[1.15,.98,1.05,0,.04],[1.6,1.0,1.06],[2.05,.84,.92,0,-.05],[2.35,.42,.5,0,-.08]],{n:8,cols:[sk]});for(let k=-2;k<=2;k++)box(head,.12,.24,.1,'#f6f0e0',k*.17,.42,.92);cone(head,.13,.28,'#2a2020',0,.76,1.02,3)}
 else T(head,[[0,.42,.45,0,.42],[.35,.78,.8,0,.2],[.75,.92,1.0,0,.08],[1.15,.98,1.05,0,.04],[1.6,.98,1.05],[2.05,.84,.92,0,-.05],[2.35,.42,.5,0,-.08]],{n:8,cols:[jaw,jaw,sk]});
 // just eyes: small faceted ovals set into the face planes
 // cosy village-style face: solid dark eyes with sparkle, little brows, blush, tiny smile
 const disc=(p,r,c,x,y,z,sx,sy,seg=8,th=Math.PI*2,ts=0)=>{const d=add(p,new THREE.CylinderGeometry(r,r,.012,seg,1,false,ts,th),c,x,y,z);d.rotation.x=Math.PI/2;d.scale.set(sx,1,sy);return d};
 const bearded=S.beard==='short'||S.beard==='long';
 // heroic heads are sculpted, so the same face sits wherever that head's surface is
 const F=heroic&&RACE_FACE[S.race+(fem?'.f':'')],eyeY=F?1.1:1.0,dragon=heroic&&['Dragonborn','Werewolf','Lizardfolk','Minotaur','Aarakocra','Kobold'].includes(S.race); // muzzles and beaks have their own mouth
 const M=MOODS[S.mood];
 refs.eyes=[-1,1].map(s=>{const g=grp(head,s*.38,eyeY,F?F[0]+.035:.915);g.rotation.y=s*(F?.3:.42);
  if((S.stern||M)&&shape!=='skull'&&!S.eyeSpark){const [open,tilt,up]=M||[1,.2,0],eh=.15*open,ey=-.01+(eh-.15)*.3;const lit=S.eyeGlow||R.glow&&shade(S.eye,.15); // narrow eyes under a heavy lid and a low brow, no sparkle
   box(g,.36,eh,.012,lit?glow(lit):'#cfc8ba',0,ey,.01);if(!lit)box(g,.15,Math.min(.17,eh),.012,shade(S.eye,-.3),s*-.02,ey,.018);box(g,.07,Math.min(.1,eh*.7),.012,'#0d090c',s*-.02,ey,.026);
   box(g,.44,.07,.03,'#1a1214',s*.01,ey+eh/2+.02,.02).rotation.z=s*(M?tilt*.3:.12);
   if(S.hat!=='helm'&&S.hat!=='horned'&&!shroom)box(g,.46,fem?.07:.1,.05,S.hair==='bald'||covered?shade(S.skin,-.45):shade(S.hairC,-.15),s*.01,.24+up,F?F[3]-F[0]+.015:.03).rotation.z=s*tilt;
   return g}
  if(fem&&heroic)box(g,.13,.032,.02,'#140d10',s*.15,.15,.03).rotation.z=s*.6; // lashes
  if(shape==='skull')disc(g,.27,'#140d10',0,0,.004,1,1);
  if(S.eyeGlow){disc(g,.3,S.eyeDark||'#0a0406',0,0,.014,1,1);disc(g,.18,glow(S.eyeGlow),0,0,.03,1,1)}
  if(S.eyeSpark)[[[0,0],[.34,.16],[.28,.34],[.78,.6]],[[0,0],[.4,-.06],[.52,.1],[.9,.02]],[[0,0],[.18,.3],[.36,.34],[.3,.72]]].forEach((path,k)=>{ // a game effect: lightning crackling out of the eyes
   const bolt=grp(g,0,0,.08);bolt.scale.setScalar(1.7);bolt.userData.live={zap:k*2+(s>0?1:0)};
   path.slice(1).forEach(([x,y],i)=>{const [px,py]=path[i],dx=(x-px)*s,dy=y-py;box(bolt,Math.hypot(dx,dy)+.04,.09-i*.022,.03,glow(S.eyeSpark),(x+px)*s/2,(y+py)/2,0).rotation.z=Math.atan2(dy,dx)})})
  else disc(g,shape==='skull'?.1:.17,R.glow||shape==='skull'?glow(shade(S.eye,.15)):shade(S.eye,-.78),0,0,.016,.82,1.08);   // solid dark oval eye
  if(shape!=='skull'){if(!S.eyeGlow){disc(g,.055,glow('#ffffff'),s*.035,.075,.026,1,1,6);               // big sparkle
  disc(g,.025,glow('#ffffff'),s*-.04,-.06,.026,1,1,6)}                             // small sparkle
  if(S.hat!=='helm'&&S.hat!=='horned'&&!shroom)box(g,.2,.045,.02,S.hair==='bald'||covered?shade(S.skin,-.4):S.hairC,s*.02,.32,F?F[3]-F[0]+.015:.02).rotation.z=s*.18} // short soft brow
  return g});
 if(!bearded&&!noFace&&!dragon&&!thrall&&!shroom&&!S.grim&&!S.stern)[-1,1].forEach(s=>{const c=grp(head,s*.52,.72,F?F[1]+.025:.83);c.rotation.y=s*.55;disc(c,.13,mix(S.skin,'#ff7f86',.42),0,0,.01,1.25,.62)}); // blush
 if(!bearded&&!beast&&!noFace&&!dragon&&!S.grim&&!(heroic&&S.race==='Harengon')){const m=grp(head,0,.56,F?F[2]+.03:1.035);if(M&&!thrall){const [,,,w,o,c]=M;box(m,w,o,.02,'#4a2428',0,0,.012);if(o>.1)box(m,w*.8,.035,.02,'#e6dfd0',0,o/2-.03,.018);if(c)[-1,1].forEach(s=>{box(m,.13,.045,.02,'#4a2428',s*(w/2+.03),c*.45,.008).rotation.z=s*Math.sign(c)*.75})}
  else if(S.stern&&!thrall)box(m,.34,.045,.02,'#4a2428',0,0,.012);else disc(m,.08,'#5a2a2e',0,0,.012,1.3,1,8,thrall?Math.PI*2:Math.PI,-Math.PI/2)} // tiny smile (a thrall's mouth hangs open)
 // the mind flayer's hold: a ring over the head, easy to spot from above
 if(thrall){const hold=add(head,new THREE.TorusGeometry(.95,.1,4,14),glow('#a45cff'),0,3.1);hold.rotation.x=Math.PI/2}
 if(beast){T(head,[[.3,.62,.42,0,.62],[.9,.56,.4,0,.6],[1.5,.4,.3,0,.58],[1.85,.22,.18,0,.58]],{n:6,axis:'z',cols:[sk]});if(shape==='beast')sph(head,.17,'#2a1a1a',0,.7,1.86)}
 else if(shape==='bird'){cone(head,.45,1.35,'#e8a83a',0,.72,1.5,4).rotation.x=Math.PI/2+.18;cone(head,.28,.7,'#c8842a',0,.45,1.25,3).rotation.x=Math.PI/2-.15}
 else if(shape==='skull'||heroic||shroom){}
 else if(R.cat)cone(head,.12,.2,'#d98a9a',0,.92,1.08,3).rotation.x=Math.PI/2;
 else cone(head,R.nose?.3:.17,R.nose?.62:.42,R.nose?shade(sk,.04):sk,0,.95,R.nose?1.25:1.12,3).rotation.x=Math.PI/2;
 if(heroic){ // modelled ears, horns and tusks; the Ears and Horns choices still apply
  const own={Human:['round'],Elf:['long'],Dwarf:['round'],Halfling:['small'],Gnome:['small'],'Half-Orc':['long',.62],Tiefling:['long',.55],Tabaxi:['cat'],Goliath:['round'],Aasimar:['round'],Goblin:['goblin'],Fairy:['long',.75],Dhampir:['long',.5],Werewolf:['cat',1.05],Centaur:['long',.45],Satyr:['goblin',.55],Minotaur:['goblin',.6],Firbolg:['goblin',.7],'Half-Elf':['long',.62],Dryad:['long',.75],Mermaid:['long',.75],Spiderkin:['long',.62],Zombie:['round'],Demon:['goblin',.8]}[S.race];
  const [ear,size=1]=S.ears==='race'?own||[]:[{elf:'long'}[S.ears]||S.ears];
  if(ear&&ear!=='none'&&ear!=='rabbit'&&!(ear==='cat'&&covered))racePart(head,'ear.'+ear,heroC,v=>v.map((c,i)=>[.95,1.18,-.08][i]+(c-[.95,1.18,-.08][i])*size));
  if(horns==='tief'||horns==='drag')racePart(head,'horn.'+horns,{...heroC,horn:horns==='tief'?'#4a3238':heroC.horn});
  if(R.tusks)racePart(head,'tusk',heroC,fem?v=>v.map((c,i)=>[.33,.42,1.04][i]+(c-[.38,.42,1.08][i])*.65):undefined);
 }
 // parts that only exist as models, so they are used on any head
 if(ears==='rabbit'&&!covered)racePart(head,'ear.rabbit',heroC);
 if(horns==='ram'||horns==='bull')racePart(head,horns==='ram'?'horn.tief':'horn.bull',{...heroC,horn:'#d8c8a8',bone:'#efe2c4'});
 if(heroic&&S.race==='Aarakocra')racePart(head,'beak',{...heroC,bone:'#e8a83a'});
 if(heroic&&S.race==='Minotaur')add(head,new THREE.TorusGeometry(.24,.055,4,10),MM(GOLD),0,.28,1.8);
 [-1,1].forEach(s=>{
  const plainEars=S.ears!=='race'||(!beast&&!noFace&&!shroom);
  if(heroic||(S.mark==='missing'&&S.markAt==='ear'&&s===1)){}
  else if(ears==='elf')cone(head,.2,1.1,sk,s*1.3,1.3,-.05,3).rotation.z=-s*(Math.PI/2-.5);
  else if(ears==='goblin')cone(head,.36,1.8,sk,s*1.78,1.2,0,3).rotation.z=-s*(Math.PI/2-.15);
  else if(ears==='cat'){if(!covered)cone(head,.4,.8,sk,s*.6,2.3,0,3).rotation.z=-s*.35}
  else if(ears!=='none'&&ears!=='rabbit'&&plainEars)sph(head,ears==='small'?.17:.22,sk,s*(shape==='round'?1.15:.98),1.05,-.05,.45,1,.75);
  if(horns==='antlers'){const g=grp(head,s*.5,2.1,-.1);g.rotation.z=-s*.5;cyl(g,.09,.14,1.7,'#c9ad82',0,.8,0,5);[[.7,.9,.7],[1.3,-.75,.6],[1.6,.5,.5]].forEach(([y,a,l])=>{const t=grp(g,0,y,0);t.rotation.z=a*s;cone(t,.08,l*1.5,'#d8c096',0,l*.7,0,4)})}
  if(horns==='tief'&&!heroic){const g=grp(head,s*.5,2.1,.2);g.rotation.z=-s*.45;cone(g,.2,.8,'#3a2a2e',0,.4,0,5);const g2=grp(g,0,.72,0);g2.rotation.x=-1;cone(g2,.13,.6,'#4a3840',0,.28,0,5)}
  if(horns==='drag'&&!heroic){const g=grp(head,s*.45,1.8,-.7);g.rotation.set(-1.3,0,-s*.25);cone(g,.2,1.3,'#efe2c4',0,.65,0,5)}
  if(R.tusks&&!heroic)cone(head,.08,.32,'#f4ecd8',s*.3,.45,.98,3);
 });
 if(R.halo){const hl=refs.halo=add(head,new THREE.TorusGeometry(.8,.06,4,14),glow(GOLD),0,3.0,0);hl.rotation.x=Math.PI/2;addGlow(hl,GOLD,2.6)}
 const bare0=head.children.length;
 if(!covered&&S.hair!=='bald'){
  if(['short','long','bun','braids'].includes(S.hair)){if(heroic)skullCap(head,fem,hc,1.075,HAIRLINE);else{const hg=grp(head,0,1.25,0);hg.rotation.x=-.3;T(hg,[[0,1.04,1.1,0,-.05],[.45,1.05,1.12,0,-.02],[.9,.9,.99,0,-.07],[1.22,.45,.56,0,-.1]],{n:8,dbl:1,cols:[hc],cap0:false})}}
  if(S.hairFloat)for(let k=0;k<11;k++){const a=Math.PI*(.85+k*.13),x=Math.cos(a),z=Math.sin(a),h=2.6+(k*7%5)*.35,bend=k%2?.5:-.5; // a game effect: locks lifting off the head
   const lock=grp(head,x*.8,1.5,z*.8);lock.userData.live={sway:k};
   T(lock,[[0,.3,.3],[h*.35,.27,.27,x*.8,z*.6],[h*.7,.17,.17,x-z*bend,z*.7+x*bend],[h,.03,.03,x*1.7,z*1.1]],{n:5,cols:[hc]})}
  else if(S.hair==='long')T(head,[[1.7,.98,.42,0,-.66],[.4,1.0,.42,0,-.78],[-.9,.92,.32,0,-.72]],{n:6,dbl:1,cols:[hc]});
  if(S.hair==='bun')sph(head,.48,hc,0,2.15,-.82);
  if(S.hair==='braids')[-1,1].forEach(s=>{T(head,[[1.0,.2,.2],[-.9,.13,.13]],{n:5,cols:[hc]},s*.98,0,.15);sph(head,.16,trim,s*.98,-.95,.15)});
  if(S.hair==='mohawk'){if(heroic)skullCap(head,fem,hc,1.05,p=>Math.min(.22-Math.abs(p.x),HAIRLINE(p)));
   const out=heroic?1.13:1;for(let k=0;k<5;k++){const a=-.4+k*.4;cone(head,.2,.75,hc,0,1.2+1.15*out*Math.cos(a),-1.12*out*Math.sin(a),3).rotation.x=-a}}
 if(S.hairGlow)head.children.slice(bare0).forEach(c=>c.traverse(o=>{if(o.isMesh)o.material=glow(S.hairGlow)}));
 }
 if(S.beard==='short'||S.beard==='long'){ // along the jaw, under the mouth: sideburns, a moustache, then the chin
  const r=S.beard==='long'?[[.42,.86,.86,0,.2],[.1,.76,.74,0,.36],[-.35,.62,.45,0,.66],[-.9,.42,.3,0,.76],[-1.5,.05,.06,0,.72]]:[[.42,.86,.86,0,.2],[.2,.76,.79,0,.28],[-.05,.54,.62,0,.38],[-.3,.22,.28,0,.5]];
  let front=1.05;if(heroic){const {v}=RACE_PARTS['head.'+S.race+(fem?'.f':'')];front=0;for(let i=0;i<v.length;i+=3)if(v[i+1]<65&&Math.abs(v[i])<10)front=Math.max(front,longer?longer([0,0,v[i+2]/100])[2]:v[i+2]/100); // follow how far this chin sticks out
   r.forEach(q=>q[4]+=Math.max(0,front-.96))}
  [-1,1].forEach(s=>{T(head,[[1.15,.05,.1,s*.94,.12],[.75,.08,.2,s*.88,.26],[.36,.1,.28,s*.74,.4]],{n:5,cols:[hc]});T(head,[[.7,.1,.07,s*.1,front],[.58,.17,.09,s*.34,front-.01],[.4,.1,.07,s*.6,front-.08],[.22,.03,.03,s*.68,front-.14]],{n:6,cols:[shade(hc,.12)]})});
  T(head,r,{n:8,cols:[hc]})}
 if(S.face==='glasses'){[-1,1].forEach(s=>{const g=grp(head,s*.42,eyeY,1.07);g.rotation.y=s*.4;add(g,new THREE.TorusGeometry(.27,.045,4,10),MM(GOLD))});box(head,.3,.06,.05,MM(GOLD),0,eyeY+.06,1.17);[-1,1].forEach(s=>{box(head,.06,.07,1.05,MM(GOLD),s*.97,eyeY+.08,.55).rotation.y=s*.12;box(head,.12,.12,.08,MM(shade(GOLD,-.25)),s*.72,eyeY+.08,1.04)})}
 if(S.face==='monocle'){const g=grp(head,.4,eyeY,F?F[0]+.12:1.05);g.rotation.y=.42;add(g,new THREE.TorusGeometry(.29,.055,4,12),MM(GOLD));
  for(let k=1;k<=7;k++)sph(g,.045,MM(GOLD),.27+Math.sin(k/7*Math.PI)*.2,-k*.17,-k*.025)} // and its chain
 if(S.face==='eyepatch'){const g=grp(head,.4,eyeY,1.0);g.rotation.y=.42;disc(g,.33,LEATHER,0,0,.045,1,1,6);disc(g,.26,'#17110f',0,0,.06,1,1,6);sph(g,.05,MM(GOLD),0,.3,.07);box(head,2.0,.1,.06,'#17110f',0,eyeY+.32,heroic?1.08:1.02).rotation.z=-.28}
 if(S.face==='mask'){T(head,[[.05,.55,.55,0,.44],[.4,.86,.88,0,.24],[.82,1.0,1.09,0,.1]],{n:8,dbl:1,cols:[shade(top,-.35),shade(top,-.5)],cap0:false,cap1:false});T(head,[[.82,1.02,1.11,0,.1],[.95,1.03,1.12,0,.09]],{n:8,dbl:1,cols:[trim],cap0:false,cap1:false})}
 if(S.mark&&S.mark!=='none'){ // a face mark: where on the face, then what
  const at={cheek:[.55,.72,F?F[1]+.04:.86],forehead:[.28,1.5,F?F[0]+.04:.98],eye:[.38,eyeY,F?F[0]+.06:.95],nose:[0,.98,F?F[0]+.12:1.06],mouth:[.22,.56,F?F[2]+.05:1.06],ear:[1,1.05,-.05]}[S.markAt]||[.55,.72,.86];
  const g=grp(head,...at);if(S.markAt==='ear')g.rotation.y=Math.PI/2;else if(S.markAt==='cheek')g.rotation.y=.55;
  const m=S.mark,tone=shade(sk,-.5);
  if(m==='scar'){box(g,.07,.62,.05,'#8a3a3a').rotation.z=.5;[-.15,.05,.22].forEach(y=>box(g,.24,.03,.06,'#d9b0a0',y*.5,y).rotation.z=.5)}
  else if(m==='tattoo'){disc(g,.2,'#243a5a',0,0,.02,1,1,6);disc(g,.1,sk,0,0,.03,1,1,6);[0,1,2].forEach(k=>box(g,.05,.26,.04,'#243a5a',0,0,.03).rotation.z=k*1.05)}
  else if(m==='burn'){disc(g,.3,shade(sk,-.4),0,0,.02,1,1.3,7);disc(g,.17,'#6a2a22',.04,-.04,.03,1,1.2,6)}
  else if(m==='bitten'){disc(g,.26,'#7a2a2a',0,0,.02,1,1,5);disc(g,.12,'#2a0a0a',0,0,.03,1,1,5);[0,1,2,3,4].forEach(k=>sph(g,.05,'#f4ecd8',Math.cos(k*1.26)*.3,Math.sin(k*1.26)*.3,.05))}
  else if(m==='extra'){g.position.y+=S.markAt==='eye'?.32:0;disc(g,.17,shade(S.eye,-.78),0,0,.02,.82,1.08);disc(g,.05,glow('#ffffff'),.03,.07,.03,1,1,6)}
  else if(m==='missing'){disc(g,S.markAt==='eye'?.3:.2,'#2a0f10',0,0,.04,1,1,8);box(g,.06,.7,.05,'#8a3a3a',.12,0,.06).rotation.z=.4} // a dark hollow where it was
 }
 if(S.neck==='scarf'){const d=shade(trim,-.22);T(model,[[4.9,1.0,.8*DEEP],[5.15,1.12,.92*DEEP],[5.4,.82,.72*DEEP],[5.62,.55,.52*DEEP]],{n:8,cols:[d,trim,d],cap0:false,cap1:false,dbl:1},0,hipY,0);
  const g=grp(model,.55,hipY+5.05,1.0*dw*deep(4.6));g.rotation.z=.16;T(g,[[0,.3,.12],[-1.1,.34,.1,0,.08],[-2,.38,.07,0,.06]],{n:4,cols:[trim,d]});T(g,[[-2,.38,.07,0,.06],[-2.2,.4,.07,0,.06]],{n:4,cols:[gold]})}
 if(S.neck==='apron'){const c='#e8e0d0',d=shade(c,-.16),z=y=>1.1*dw*deep(y);
  box(model,2.4*w,3.6,.12,c,0,hipY+2.1,z(2.1));box(model,2.46*w,.24,.16,d,0,hipY+.4,z(2.1));box(model,2.6*w,.28,.16,trim,0,hipY+1.3,z(2.1)+.02);
  box(model,1.1*w,.8,.1,d,0,hipY+.95,z(2.1)+.09);box(model,1.16*w,.12,.12,trim,0,hipY+1.36,z(2.1)+.1);
  [-1,1].forEach(s=>{box(model,.22,1.5,.1,d,s*.7*w,hipY+4.55,z(4.5)).rotation.z=s*.12;sph(model,.11,MM(GOLD),s*.66*w,hipY+3.85,z(3.8)+.06)})}
 if(S.neck==='amulet'){const y=hipY+3.9,z=1.18*dw*deep(3.9);add(model,new THREE.TorusGeometry(.8,.05,4,12),MM(GOLD),0,hipY+4.75,.35*dw).rotation.x=Math.PI/2-.75;
  add(model,new THREE.TorusGeometry(.36,.09,4,8),MM(GOLD),0,y,z);sph(model,.12,MM(GOLD),0,y+.48,z-.03);addGlow(add(model,new THREE.OctahedronGeometry(.3),glow(S.eye),0,y,z+.04),S.eye,1.6)}
 const dk=(c,a=-.3)=>shade(c,a),band=(y,r,h,c,o={})=>T(head,[[y,r,r],[y+h,r,r]],{n:8,cols:[c],...o});
 const shell=(grow,tilt,c)=>{if(heroic)return skullCap(head,fem,c,grow,HELMLINE);const hg=grp(head,0,1.2,0);hg.rotation.x=tilt;return T(hg,[[-.3,1.08,1.14,0,-.04],[.4,1.1,1.16],[.9,.94,1.02,0,-.06],[1.28,.4,.48,0,-.08]],{n:8,metal:1,dbl:1,cols:[METAL],cap0:false})};
 const steel=()=>{shell(1.12,-.55,{metal:METAL,dbl:1});
  if(heroic){rim(head,fem,{metal:gold,dbl:1},1.15,HELMLINE,.17);skullCap(head,fem,{metal:gold,dbl:1},1.155,p=>Math.min(.09-Math.abs(p.x),HELMLINE(p)))} // brow band and ridge
  else{const g=grp(head,0,1.2,0);g.rotation.x=-.55;T(g,[[-.3,1.11,1.17,0,-.04],[-.1,1.12,1.18,0,-.03]],{n:8,metal:1,cols:[gold],cap0:false,cap1:false})}};
 switch(S.hat){
  case'horned':{steel();[-1,1].forEach(s=>{const g=grp(head,s*1.0,1.85,-.1);g.rotation.z=-s*1.1;T(g,[[-.05,.36,.36],[.18,.36,.36]],{n:8,metal:1,cols:[gold]});T(g,[[.15,.29,.29],[.65,.22,.22]],{n:6,cols:['#efe2c4']});
    const g2=grp(g,0,.65,0);g2.rotation.z=s*.55;T(g2,[[0,.22,.22],[.5,.15,.15],[1.05,.02,.02]],{n:6,cols:['#e2d0aa','#c9ad82']})});break}
  case'helm':{steel();const z=heroic?F[0]+.16:1.16,y=heroic?1.34:1.15;T(head,[[y-.42,.06,.06,0,z],[y-.25,.12,.08,0,z],[y+.4,.09,.08,0,z-.01]],{n:6,metal:1,cols:[METAL,METAL]});break}
  case'circlet':{const k=heroic?1.1:1;[[1.71,gold],[1.79,dk(gold,-.2)]].forEach(([y,c])=>{const r=add(head,new THREE.TorusGeometry(1.04,.05,4,14),MM(c),0,y);r.rotation.x=Math.PI/2;r.scale.setScalar(k)});
   T(head,[[1.57,.02,.02],[1.75,.2,.08],[1.95,.02,.02]],{n:4,metal:1,cols:[gold]},0,0,1.06*k);addGlow(sph(head,.11,glow(S.eye),0,1.75,1.14*k),S.eye,.7);break}
  case'feather':case'cap':{const g=grp(head,0,1.95,-.08);g.rotation.z=S.hat==='cap'?.2:-.18;
   T(g,[[0,1.06,1.1],[.14,1.08,1.12]],{n:8,cols:[trim]});T(g,[[.1,1.2,1.24],[.3,1.24,1.28],[.55,.9,.95],[.66,.3,.34]],{n:8,cols:[dk(top),top,dk(top,.1)]});
   const q=grp(g,S.hat==='cap'?.95:-.95,.25,-.2);q.rotation.set(-.6,0,S.hat==='cap'?-.6:.65);sph(q,.14,MM(GOLD),0,0,0);
   const L=S.hat==='cap'?.75:1.25;T(q,[[0,.04,.03],[.6*L,.24,.04],[1.5*L,.19,.035],[2.1*L,.02,.02]],{n:4,cols:[trim,dk(trim,.25),trim]});T(q,[[0,.04,.05],[1.9*L,.015,.05]],{n:4,cols:[dk(trim,-.4)]});break}
  case'tophat':{T(head,[[2.06,1.45,1.45],[2.14,1.55,1.55],[2.22,1.45,1.45]],{n:10,cols:['#1d161c','#2e2430']});
   T(head,[[2.2,.88,.88],[2.9,.82,.82],[3.7,.93,.93],[3.82,.8,.8]],{n:10,cols:['#241b22','#2e2430','#1d161c']});
   T(head,[[2.22,.91,.91],[2.55,.89,.89]],{n:10,cols:[trim],cap0:false,cap1:false});box(head,.34,.3,.08,MM(GOLD),0,2.38,.89);box(head,.16,.13,.05,trim,0,2.38,.93);break}
  case'bandana':{if(heroic){skullCap(head,fem,top,1.09,BANDLINE).material=DBL;rim(head,fem,dk(top),1.11,BANDLINE,.2).material=DBL}else{const hg=grp(head,0,1.25,0);hg.rotation.x=-.35;T(hg,[[.28,1.07,1.13,0,-.05],[.7,1.0,1.07,0,-.04],[1.2,.5,.6,0,-.1]],{n:8,dbl:1,cols:[top],cap0:false});T(hg,[[.28,1.1,1.16,0,-.05],[.45,1.08,1.14,0,-.05]],{n:8,dbl:1,cols:[dk(top)],cap0:false,cap1:false})}
   sph(head,.2,dk(top),0,1.35,-1.3);[-1,1].forEach(s=>{const g=grp(head,s*.12,1.3,-1.35);g.rotation.set(-2.5,0,s*.35);T(g,[[0,.08,.05],[.55,.2,.05],[1.0,.02,.02]],{n:4,cols:[top,dk(top)]})});break}
  case'hood':{if(heroic){skullCap(head,fem,top,1.14,HOODLINE).material=DBL;skullCap(head,fem,trim,1.165,p=>Math.min(HOODLINE(p),.13-HOODLINE(p))).material=DBL}else{const hg=grp(head,0,1.2,0);hg.rotation.x=-.45;T(hg,[[0,1.12,1.18,0,-.1],[.5,1.14,1.2,0,-.03],[1.0,.95,1.05,0,-.1],[1.35,.3,.4,0,-.4]],{n:8,dbl:1,cols:[top],cap0:false});T(hg,[[0,1.15,1.21,0,-.1],[.14,1.16,1.22,0,-.09]],{n:8,dbl:1,cols:[trim],cap0:false,cap1:false})}
   T(model,[[5.35,.6,.6],[4.85,1.85*w,1.06*dw],[4.1,1.98*w,1.1*dw]],{n:7,dbl:1,cols:[top,dk(top,-.18)],cap0:false,cap1:false},0,hipY,0);
   T(model,[[4.22,1.97*w,1.11*dw],[4.02,2.01*w,1.13*dw]],{n:7,dbl:1,cols:[trim],cap0:false,cap1:false},0,hipY,0);sph(model,.2,MM(GOLD),0,hipY+4.55,1.12*dw*deep(4.5));break}
  case'mushroom':{const cap=grp(head);cap.rotation.x=-.1; // a floppy bell, tipped back off the eyes
   if(shroom)cap.scale.setScalar(Math.min(1.25,.9+.1*S.height));else cap.position.y=.25; // older ones carry a bigger cap
   const P=[[1.38,2.3],[1.55,2.45],[2.0,2.1],[2.75,1.8],[3.45,1.3],[3.95,.65],[4.1,.12]],tan='#d9c48c'; // [height, radius]
   T(cap,[[1.85,.8,.8],...P.map(([y,r],i)=>[y,r,r,i===0?.08:0,i>4?-.25:0])],{n:11,cols:['#efe2c4',shade(tan,-.3),shade(tan,-.08),tan,tan,shade(tan,.1),shade(tan,.15)]});
   for(let i=0;i<16;i++){const g=grp(cap);g.rotation.y=i/16*Math.PI*2;box(g,.06,.07,1.35,'#b8a06c',0,1.6,1.5).rotation.x=.3} // gills
   [[0,2.3,.2],[.7,3.0,.14],[1.3,1.9,.24],[2.1,2.6,.17],[2.9,2.0,.2],[3.5,3.2,.22],[4.2,2.2,.15],[4.9,2.8,.24],[5.6,1.85,.17],[5.9,3.55,.12],[.4,1.75,.11],[3.1,3.6,.13]].forEach(([a,y,r])=>{
    const i=P.findIndex(([py])=>py>y),[y0,r0]=P[i-1],[y1,r1]=P[i],rad=(r0+(r1-r0)*(y-y0)/(y1-y0))*.975,m=sph(cap,r,'#8f7f48',Math.sin(a)*rad,y,Math.cos(a)*rad);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(Math.sin(a)*(y1-y0),r0-r1,Math.cos(a)*(y1-y0)).normalize());m.scale.z=.3});break}
  case'toadstool':{const cap=grp(head);cap.rotation.x=-.08; // a wide flat cap, pulled low
   const P=[[1.5,2.75],[1.72,2.85],[2.15,2.2],[2.55,1.35],[2.78,.5],[2.82,.1]],red='#8a3426'; // [height, radius]
   T(cap,[[1.85,.85,.85],...P.map(([y,r])=>[y,r,r])],{n:11,cols:['#d8b888',shade(red,-.45),shade(red,-.15),red,shade(red,.12),shade(red,.2)]});
   for(let i=0;i<18;i++){const g=grp(cap);g.rotation.y=i/18*Math.PI*2;box(g,.05,.06,1.8,'#a8845a',0,1.66,1.75).rotation.x=.17}
   [[0,2.2,.16],[.8,1.9,.11],[1.5,2.4,.13],[2.2,1.95,.17],[2.9,2.3,.1],[3.7,1.85,.14],[4.4,2.35,.16],[5.1,2.0,.1],[5.7,2.55,.12]].forEach(([a,y,r])=>{
    const i=P.findIndex(([py])=>py>y),[y0,r0]=P[i-1],[y1,r1]=P[i],rad=(r0+(r1-r0)*(y-y0)/(y1-y0))*.975,m=sph(cap,r,'#e8b060',Math.sin(a)*rad,y,Math.cos(a)*rad);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(Math.sin(a)*(y1-y0),r0-r1,Math.cos(a)*(y1-y0)).normalize());m.scale.z=.3});
   if(shroom){const ember=glow('#ff8a2a'),crack=(p,pts,w)=>pts.slice(1).forEach((b,i)=>{const a=new THREE.Vector3(...pts[i]),c=new THREE.Vector3(...b),v=c.clone().sub(a),m=box(p,w,v.length()+w,w,ember);m.position.copy(a).add(c).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize())});
    crack(head,[[-.85,1.3,.68],[-.66,.85,.86],[-.74,.45,.7]],.05);crack(head,[[.6,.3,.82],[.34,.0,.9]],.05);
    refs.arms.forEach(({el,sh,s})=>{const x=.36*wa;crack(el,[[s*x*.3,-.2*al,x],[-s*x*.2,-.8*al,x*1.05],[s*x*.35,-1.5*al,x*.9]],.09);crack(sh,[[0,-.6*al,x*1.3],[s*x*.4,-1.3*al,x*1.25],[0,-2.0*al,x]],.09)});
    const sash=grp(model,.5*w,hipY+1.1,1.0*dw);T(sash,[[0,.3,.1],[-1.6,.42,.08,0,.12],[-2.9,.3,.05,0,.1]],{n:4,cols:[S.trim,shade(S.trim,-.25)]})}
   break}
  case'wizard':{T(head,[[2.12,2.0,2.0],[2.2,2.15,2.15],[2.3,1.95,1.95]],{n:10,cols:[dk(top),top]});band(2.26,1.02,.32,trim);
   T(head,[[2.55,1.0,1.0],[3.5,.66,.66,0,-.08],[4.5,.36,.36,0,-.28],[5.2,.2,.2,.1,-.6],[5.45,.02,.02,.3,-1.0]],{n:8,cols:[top,dk(top,-.1),top,dk(top,-.15)]});
   box(head,.34,.3,.1,MM(GOLD),0,2.42,1.0);box(head,.14,.12,.05,glow(S.eye),0,2.42,1.06);break}
  case'crown':{add(head,new THREE.CylinderGeometry(.82,.86,.38,10,1,true),{metal:GOLD,dbl:1},0,2.25,0);
   [2.06,2.44].forEach(y=>{add(head,new THREE.TorusGeometry(y<2.2?.87:.83,.055,4,10),MM(shade(GOLD,-.25)),0,y,0).rotation.x=Math.PI/2});
   for(let i=0;i<5;i++){const a=i/5*Math.PI*2+Math.PI/2,x=Math.cos(a)*.82,z=Math.sin(a)*.82;T(head,[[2.42,.17,.09],[2.62,.09,.07],[2.86,.01,.01]],{n:4,metal:1,cols:[gold]},x,0,z);sph(head,.075,MM('#f4ecd8'),x,2.88,z)}
   addGlow(sph(head,.12,glow('#e5484d'),0,2.25,.88),'#e5484d',.8);break}
 }
 const back=-1.04*dw*(B?B.z(3.8):S.torso==='broad'?1.08:1);
 if(S.cape==='cape'||S.cape==='long'){const cc=metal?top:shade(top,-.18),long=S.cape==='long',len=long?hipY+4:tail?4:hipY+2.4,n=2,sh=len/n,cw=(long?4.2:3.5)*w;let p=refs.cape=grp(model,0,shY+.2,back);
  const half=k=>cw/2*(.88+.14*k);
  for(let i=0;i<n;i++){const a=half(i),b=half(i+1);T(p,[[0,a,.09],[-sh,b,.14]],{n:4,cols:[cc]});
   [-.5,.5].forEach(f=>T(p,[[0,.03,.13,a*f],[-sh,.2,.17,b*f]],{n:4,cols:[shade(cc,-.18)]}));
   if(i===n-1)T(p,[[-sh+.3,b*.98,.17],[-sh-.02,b*1.01,.17]],{n:4,cols:[trim]});p=grp(p,0,-sh,0);refs.capeSegs.push(p)}
  T(refs.cape,[[-.02,cw/2*.92,.17],[.24,cw/2*.8,.14]],{n:4,cols:[trim]});[-1,1].forEach(s=>sph(refs.cape,.2,MM(GOLD),s*cw*.34,.1,.14))}
 if(S.cape==='quiver'){const q=grp(model,.5*w,hipY+3,back-.55),dark=shade(LEATHER,-.35);q.rotation.z=-.5;
  T(q,[[-2,.42,.42],[-1.75,.56,.56],[1.6,.72,.72]],{n:8,cols:[dark,LEATHER]});[[-1.75,.6],[1.55,.79]].forEach(([y,r])=>T(q,[[y,r,r],[y+.32,r+.02,r+.02]],{n:8,cols:[trim],cap0:false,cap1:false}));T(q,[[-.15,.68,.68],[.1,.69,.69]],{n:8,cols:[dark],cap0:false,cap1:false});
  [[-.3,0],[.25,.2],[0,-.3],[.35,-.2]].forEach(([x,z])=>{cyl(q,.07,.07,1.6,WOOD,x,2.5,z,4);[0,Math.PI/2].forEach(a=>{const f=grp(q,x,3.0,z);f.rotation.y=a;T(f,[[0,.05,.02],[.25,.22,.02],[.8,.16,.02],[.95,.02,.02]],{n:4,cols:[trim,shade(trim,.25),trim]})})})}
 if(S.cape==='backpack'){const dark=shade(LEATHER,-.3),z=back-.7;
  T(model,[[1.15,1.05*w,.6],[1.45,1.3*w,.82],[3.6,1.28*w,.8],[4.15,1.05*w,.62]],{n:8,cols:[dark,LEATHER,shade(LEATHER,-.12)]},0,hipY,z);
  T(model,[[3.15,1.34*w,.87],[3.4,1.36*w,.89],[4.2,1.1*w,.67]],{n:8,cols:[trim,dark]},0,hipY,z);
  [-1,1].forEach(s=>{box(model,.24,2.3,.08,dark,s*.62*w,hipY+2.5,z-.84);box(model,.36,.3,.08,MM(GOLD),s*.62*w,hipY+2.9,z-.9)});
  const roll=grp(model,0,hipY+4.7,z+.1);roll.rotation.z=Math.PI/2;T(roll,[[-1.6*w,.45,.45],[-1.5*w,.6,.6],[1.5*w,.6,.6],[1.6*w,.45,.45]],{n:8,cols:[shade(trim,-.3),trim,shade(trim,-.3)]});
  [-.8,.8].forEach(x=>T(roll,[[x*w-.13,.64,.64],[x*w+.13,.64,.64]],{n:8,cols:[dark],cap0:false,cap1:false}))}
 if(shroom&&S.cape==='backpack'){const z=back-1.2; // a traveller's bundle, with toadstools that have taken root in it
  T(model,[[1.0,1.2*w,.7],[2.0,2.0*w,1.25],[4.2,1.9*w,1.2],[5.6,1.1*w,.7]],{n:7,cols:['#7a5c3c','#8a6a44','#97764e']},0,hipY,z);
  [[1.3,5.3,.2,1.5,.75],[-1.4,4.9,-.3,1.1,.55],[.3,5.7,-.6,.8,.45]].forEach(([x,y,dz,h,r])=>{const g=grp(model,x*w,hipY+y,z+dz);g.rotation.z=-x*.25;
   T(g,[[0,.2,.2],[h,.14,.14]],{n:6,cols:['#e8dcc0']});T(g,[[h-.1,r,r],[h+.2,r*.8,r*.8],[h+.55,.08,.08]],{n:8,cols:['#a8402c','#c8503a']});sph(g,r*.14,'#f4ecd8',0,h+.3,r*.62)})}
 if(shroom&&!stalk)for(let k=0;k<14;k++){const a=k/14*Math.PI*2,q=cone(model,.42,1.1+(k%3)*.35,k%2?S.top:shade(S.top,-.18),Math.sin(a)*1.55*w,hipY-.9,Math.cos(a)*1.0*dw,3);q.rotation.x=Math.PI}
 if(S.cape==='fairywings')[-1,1].forEach(s=>{const wing=grp(model,s*.5*w,hipY+3.8,back-.25);wing.rotation.y=s*.4;
  [[.75,7,2.1,'#bfeaff'],[2.15,4.8,1.5,'#e8c8ff']].forEach(([a,len,wide,c])=>{const f=add(wing,new THREE.OctahedronGeometry(1),glow(c),s*Math.sin(a)*len/2,Math.cos(a)*len/2,0);f.scale.set(wide/2,len/2,.07);f.rotation.z=-s*a})});
 if(S.cape==='featherwings'||S.cape==='batwings')[-1,1].forEach(s=>{const wing=grp(model,s*.7*w,hipY+3.8,back-.2);wing.rotation.y=s*.45;
  if(S.cape==='featherwings'){[1,.9,.76,.6,.44].forEach((l,k)=>{const h=6.5*l,a=.3+.09*k,f=cone(wing,.75,h,k%2?'#e4e2ea':'#fbfaff',s*(1+k*.95+Math.sin(a)*h/2),2.3+k*.45-Math.cos(a)*h/2,-k*.08,4);f.rotation.z=Math.PI+s*a;f.scale.z=.16});cyl(wing,.2,.32,5.4,'#d9d4e0',s*2.4,2.9,0,5).rotation.z=-s*1.15}
  else{const skin=shade(horns?flesh:'#5a2a44',-.35);cyl(wing,.14,.28,5.8,shade(skin,-.3),s*2.5,2.3,0,5).rotation.z=-s*1.1;[[1.5,4.2],[3.1,4.6],[4.7,3.6]].forEach(([x,l],k)=>{const m=cone(wing,1.35,l,skin,s*x,1.8+k*.65-l/2,-.05,3);m.rotation.z=Math.PI+s*.12*k;m.scale.z=.1});cone(wing,.2,1,'#e8dcc4',s*5.2,4,0,4).rotation.z=-s*.5}});
 if(tail){const cf={drag:[5,.42,1.0,-.7,.22,.8],cat:[6,.16,.75,-.9,.38,.92],tief:[6,.09,.8,-1,.28,.95],wolf:[4,.45,.95,-.85,.2,.9],horse:[4,.4,1.15,-1.05,-.14,.9],bull:[6,.12,.8,-1.2,.06,.96],bunny:[1,.6,.5,.2,0,.8]}[tail],tc=tail==='tief'?shade(sk,-.1):tail==='horse'?shade(hc,-.2):tail==='bunny'?'#f4f0e8':sk;
  const tg=refs.tail=grp(model,0,hipY+.2,horse?-7:-.75*dw);tg.rotation.x=cf[3];let p=tg,r=cf[1];
  for(let i=0;i<cf[0];i++){T(p,[[0,r,r],[-cf[2]-.05,r*cf[5],r*cf[5]]],{n:5,axis:'z',cols:[tc]});p=grp(p,0,0,-cf[2]);p.rotation.x=cf[4];r*=cf[5]}
  if(tail==='bull')sph(p,.34,shade(hc,-.2),0,0,.1);
  if(tail==='tief')cone(p,.35,.6,shade(sk,-.3),0,0,-.25,3).rotation.x=-Math.PI/2}
 if(S.held){const g=blockItem(S.held),A=refs.arms[0];g.userData.gear=true;g.scale.setScalar(.45);g.rotation.x=S.held.grip>8?0:Math.PI/2;g.position.z=S.held.grip>8?.3:0;refs.fwd[0]=S.held.grip<=8;A.hand.add(g)} // long shafts stand upright
 [[S.held?'none':S.main,0],[S.off,1]].forEach(([it,i])=>{if(it==='none')return;const A=refs.arms[i],s=A.s;
  if(it==='lute'){const l=item('lute');l.userData.gear=true;l.scale.setScalar(.38);l.position.set(0,hipY+2.4,1.05*dw);l.rotation.z=.95;model.add(l);return}
  if(['shield','towershield','buckler'].includes(it)){const sh=item(it);sh.userData.gear=true;sh.scale.setScalar(.42);sh.position.set(s*(.42*Math.max(wa/1.24,.8)+.25),-1.25*al,0);if(s<0)sh.rotation.y=Math.PI;A.el.add(sh);return}
  const g=item(it);g.userData.gear=true;g.scale.setScalar(['sword','greatsword','rapier','axe','mace','hammer','flail','club','staff','spear','trident','scythe','banner','halberd','glaive','pike','lance','maul','scimitar','sickle'].includes(it)?.45:.38);A.hand.add(g);
  if(S.stringSpark&&it==='bow'){g.children.filter(c=>c.isMesh&&c.position.z<0).forEach(c=>c.removeFromParent()); // a game effect: the bowstring is a bolt of lightning
   const jag=rng(5),up=new THREE.Vector3(0,1,0);
   for(let frame=0;frame<3;frame++){const bolt=grp(g,0,0,-4.5);bolt.userData.live={frame};
    const at=Array.from({length:10},(_,i)=>new THREE.Vector3(i%9?(jag()-.5)*1.2:0,-6.9+i*13.8/9,i%9?(i%2?1:-1)*(.35+jag()*.8):0));
    at.slice(1).forEach((p,i)=>{const d=p.clone().sub(at[i]);const m=add(bolt,new THREE.BoxGeometry(.38,d.length()+.2,.38),glow(i%3?S.stringSpark:'#ffffff'));m.position.copy(at[i]).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(up,d.normalize())})}}
  if(S.bladeGlow&&['sword','greatsword','rapier','dagger'].includes(it)){const edge=glow(S.bladeGlow); // a game effect: black blade, lit edge
   g.children.filter(c=>c.position.y>(it==='dagger'?1:3)).forEach(c=>{faceColors(c.geometry,()=>'#0d0a0c');const rim=c.clone();rim.material=edge;rim.scale.x*=1.5;rim.scale.z*=.35;g.add(rim)});
   for(let k=0;k<7;k++){const s=k%2?1:-1,f=grp(g,s*1.1,2.8+k*(it==='dagger'?.6:1.25),0);f.userData.live={flick:k};f.rotation.z=-s*.45;cone(f,.8,3.8,edge,0,1.9,0,4).scale.z=.4}} // flames off both edges
  if(['sword','greatsword','rapier','axe','mace','hammer','flail','club','dagger','rod','wand','crossbow'].includes(it)){g.rotation.x=Math.PI/2;refs.fwd[i]=true}
  else if(it==='orb')g.position.set(0,-.8,.9);else if(it==='book'){g.position.z=.55;g.rotation.x=.3}else g.position.z=.3});
 const recolour=(from,to)=>{const deep=lin(from),pale=lin(to),c=new THREE.Color();let face=0; // everything lit takes one two-tone material
  model.traverse(o=>{const a=o.isMesh&&!o.material.isMeshBasicMaterial&&o.geometry.attributes.color;if(!a)return;
   for(let i=0;i<a.count;i+=3,face++){const light=.3*a.getX(i)+.6*a.getY(i)+.1*a.getZ(i);c.copy(deep).lerp(pale,Math.min(1,Math.sqrt(light)*.8+(face*7%11)/28));for(let v=i;v<i+3&&v<a.count;v++)a.setXYZ(v,c.r,c.g,c.b)}})};
 if(S.barkSkin){ // a game effect, the final form: a tree guardian sculpted on the hero's own joints, so every pose still works
  const WOOD1='#8a5a30',DARK='#4a2c15',PALE='#b5844e',MOSS='#6f9a34',old=[];model.traverse(o=>{if(o.isMesh)old.push(o)});old.forEach(o=>o.removeFromParent());
  const bough=(p,rings,ridges=7,x=0,y=0,z=0)=>{T(p,rings,{n:8,cols:[WOOD1]},x,y,z); // a trunk with twisting grain standing proud of it
   for(let k=0;k<ridges;k++)T(p,rings.map(([ry,rx,rz,ox=0,oz=0],i)=>{const a=k/ridges*Math.PI*2+i*.4;return[ry,.04+rx*.13,.04+rz*.13,ox+Math.cos(a)*rx*.95,oz+Math.sin(a)*rz*.95]}),{n:4,cols:[k%2?DARK:PALE]},x,y,z)};
  const spike=(p,x,y,z,r,len,rx,rz,col)=>{const g=grp(p,x,y,z);g.rotation.set(rx,0,rz);cone(g,r,len,col||DARK,0,len/2,0,5);return g};
  bough(model,[[-.3,1.2,.85],[1.3,.9,.7],[2.7,1.8,1.1,0,.15],[4.2,2.5,1.35,0,.15],[5.1,1.9,1.05,0,-.1],[5.7,.7,.65]],11,0,hipY,0);
  [-1,1].forEach(s=>{sph(model,1.15,PALE,s*1.05,hipY+3.95,1.05,1.05,.75,.45).rotation.z=s*.3;spike(model,s*.9,hipY+.3,.3,.65,2.6,Math.PI,s*.25,WOOD1)}); // chest plates and hip bark
  refs.arms.forEach(({sh,el,wr,s})=>{sh.position.x=s*2.9;
   bough(sh,[[.4,.8,.8],[-1,.78,.74],[-2.9,.48,.5]],5);bough(el,[[.2,.55,.55],[-.9,.88,.82],[-2.5,.45,.46]],6);bough(wr,[[.1,.45,.4],[-.7,.62,.48],[-1.3,.42,.34]],4);
   sph(sh,1.25,WOOD1,s*.35,.55,0,1.15,.8,1.15);sph(sh,.95,PALE,s*.75,1.05,0,1.1,.6,1.05);sph(sh,.45,MOSS,s*.2,1.35,-.4,1.3,.5,1.2);
   [[.9,1.2,.4,2.2,.25,.8],[.5,1.4,-.4,2.8,-.45,.4],[1.3,.6,-.2,1.7,-.2,1.3]].forEach(([x,y,z,len,rx,rz])=>spike(sh,s*x,y,z,.33,len,rx,-s*rz));
   spike(el,s*.5,-.4,-.5,.3,1.9,-2.5,-s*.3);[-.3,0,.3].forEach(x=>spike(wr,x,-1.1,.15,.14,.95,Math.PI-.35,0))});
  refs.legs.forEach(({hip,knee,s})=>{hip.position.x=s*1.35;
   bough(hip,[[.3,.9,.9],[-1.6*lk,.98,.95,s*.1,.15],[-thighL,.52,.55,0,.35]],6);
   bough(knee,[[.15,.55,.6,0,.35],[-1.4*lk,.72,.68,0,-.25],[-3.1*lk,.4,.42,0,-.35],[-shinL,.55,.55]],5);
   sph(knee,.62,PALE,0,.1,.8,1,1.25,.65);spike(knee,0,.3,.8,.28,1.4,.35,0);
   [[-.9,1.9],[0,2.3],[.9,1.9],[Math.PI,1.5]].forEach(([a,len])=>{const g=grp(knee,0,-shinL,0);g.rotation.set(-.35,a,-s*.2);spike(g,0,.1,.2,.36,len,Math.PI/2+.2,0)})});
  [[0,1.15,4.6,.1,0],[-1.15,.85,3.6,.2,-.25],[1.15,.85,3.6,.2,.25],[-1.6,-.2,4.2,.05,-.35],[1.6,-.2,4.2,.05,.35],[0,-1,4.4,-.2,0]].forEach(([x,z,len,rx,rz],i)=>{ // long leaves of bark hanging from the belt
   const g=grp(model,x,hipY+.7,z);g.rotation.set(-rx,0,rz);T(g,[[0,.55,.14],[-len*.35,.8,.16],[-len,.02,.02]],{n:6,cols:[i%2?PALE:WOOD1,DARK]})});
  T(head,[[-.55,.06,.1,0,.75],[.2,.5,.55,0,.4],[1.0,.9,.85,0,.1],[1.7,.92,.85],[2.2,.65,.7,0,-.12]],{n:8,cols:[PALE,PALE,WOOD1,DARK]}); // a smooth mask with a pointed chin
  box(head,.16,1.0,.2,PALE,0,.85,1.02).rotation.x=-.18;
  [-1,1].forEach(s=>{box(head,.8,.16,.3,DARK,s*.42,1.4,.9).rotation.z=s*.42;const g=grp(head,s*.38,1.08,1.0);g.rotation.z=s*.38;disc(g,.2,'#140b04',0,0,0,1.5,.55);disc(g,.11,glow(S.eyeGlow||'#c6ff4a'),0,0,.02,2,.5)});
  for(let k=0;k<11;k++){const a=k/11*Math.PI*2,len=1.1+(k*5%4)*.35,g=spike(head,Math.cos(a)*.7,1.9,Math.sin(a)*.65-.1,.2,len,Math.sin(a)*.35,-Math.cos(a)*.35,k%2?PALE:WOOD1);spike(g,0,len*.4,0,.1,len*.5,.3,k%2?.7:-.7)} // crown of twigs
  const branch=grp(model,1.9,hipY+5.2,-.9);branch.rotation.set(-.25,0,-.3);cyl(branch,.12,.32,4.2,DARK,0,2.1,0,5); // a budding branch over the left shoulder
  [[1.6,1,1.4],[2.6,-1,1.2],[3.4,1,.9],[4.2,0,.7]].forEach(([y,d,len])=>{const g=spike(branch,0,y,0,.12,len,0,-d*.85);sph(g,.24,MOSS,0,len,0,.8,1.3,.8)});
  const shield=grp(model,4.3,0,.9);shield.rotation.set(0,.45,0); // a tall shield of splintered bark, standing on the ground
  [[0,.3,hipY+4.2,1.15,0,0],[-.8,1.4,hipY+2.6,.75,-.2,.07],[.85,1.1,hipY+3.4,.8,-.25,-.09],[.1,2.6,hipY+1,.55,.35,.03]].forEach(([x,foot,tip,wide,z,lean],i)=>{const h=tip-foot,g=grp(shield,x,foot,z);g.rotation.z=lean;
   T(g,[[0,.02,.02,-.3],[h*.2,wide*.6,.22,.15],[h*.45,wide*.85,.26,-.1],[h*.62,wide*1.15,.28,.15],[h*.8,wide*.7,.22,-.1],[h,.02,.02,.4]],{n:6,cols:[i%2?PALE:WOOD1,WOOD1,DARK]});
   spike(g,x<0?-wide*.7:wide*.7,h*.6,0,.25,1.5,0,x<0?.7:-.7)});
  refs.guardian=true;model.updateMatrixWorld(true);applyPose(refs,'idle',0);model.updateMatrixWorld(true);
  const blade=grp(refs.arms[0].hand,0,0,0);blade.scale.setScalar(1.15); // a flame-shaped wooden sword, held up across the body
  blade.quaternion.copy(refs.arms[0].hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(.78,.62,.08).normalize())));
  cyl(blade,.26,.26,2.6,DARK,0,-.5,0,6);sph(blade,.42,PALE,0,-1.9,0);[-1,1].forEach(s=>spike(blade,s*.2,.8,0,.3,1.5,0,-s*1.05,PALE));
  T(blade,[[.8,.4,.24],[2.6,.85,.2,.3],[3.8,.45,.2,-.2],[5.4,.95,.18,.1],[6.6,.4,.16,.5],[8,.65,.14,.1],[10,.02,.02,.6]],{n:4,cols:['#e6bd83','#c9985c']});
  [[-1,3.9,.5],[1,5.6,.9],[-1,7.4,.4]].forEach(([s,y,x])=>spike(blade,s*x,y,0,.24,1.4,0,-s*.55,'#e6bd83'));
 }
 if(S.crystal){ // a game effect: skin, clothes and gear all turn to crystal, with shards growing out
  recolour('#12537f','#d8f8ff');
  const shard=(p,x,y,z,len,rx,rz,col)=>{const m=add(p,new THREE.OctahedronGeometry(.45),col||'#8fe4ff',x,y,z);m.scale.set(1,len,1);m.rotation.set(rx,0,rz)};
  refs.arms.forEach(({sh,el,s})=>{shard(sh,s*.5,.7,0,2.6,0,-s*.7);shard(sh,s*.7,.1,-.45,1.9,-.6,-s*1.1,'#c8f4ff');shard(el,s*.45,-1,0,1.8,0,-s*.9)});
  [[0,4.4,-1.3,3.4,-.7,0],[-.9,3.3,-1.2,2.4,-.9,.55],[.9,3.1,-1.2,2.2,-.9,-.6]].forEach(([x,y,z,l,rx,rz])=>shard(model,x*w,hipY+y,z*dw,l,rx,rz));
  [[0,2.5,0,1.7,0],[-.6,2.25,-.2,1.2,.55],[.6,2.25,-.2,1.2,-.55]].forEach(([x,y,z,l,rz])=>shard(head,x,y,z,l,-.15,rz,'#c8f4ff'))}
 model.traverse(o=>{if(o.isMesh)o.castShadow=true});
 model.scale.setScalar(sc);refs.sc=sc;refs.blob=w*sc;
 refs.body=(hipY+5.8+2.45*hk)*sc;refs.H=(hipY+5.8+2.45*hk+(S.barkSkin?2.6*hk:S.hat==='wizard'?3.4*hk:S.hat==='tophat'?1.6*hk:horns==='antlers'?1.5*hk:R.halo||S.hat==='feather'||S.hat==='horned'?.9:S.hat==='helm'?.4:0))*sc;
 return{model,refs}
}

// Poses a hero's limbs and neck t seconds into idle or an animation. Returns how high the body hops (y), how far a cape lifts (cw)
// slides forward (z), leans (tilt), sways and turns (spin).
export function applyPose(r,pose,t){const [A,B]=r.arms,[L0,L1]=r.legs;
 r.arms.forEach((a,i)=>{const f=r.fwd[i];a.sh.rotation.set(f?-.25:0,0,a.s*.1);a.el.rotation.set(f?-.7:-.12,0,0)});
 r.legs.forEach(l=>{l.hip.rotation.set(0,0,0);l.knee.rotation.x=0});r.neck.rotation.set(0,0,0);
 let y=0,z=0,cw=0,tilt=0,sway=0,spin=0;
 const once=d=>(t%d)/d,ease=d=>Math.min(1,once(d)*5,(1-once(d))*5),hipY=L0.hip.position.y; // ease: into a held pose and out again
 const free=r.fwd[0]&&!r.fwd[1]?B:A,toFace=a=>{if(r.fwd[r.arms.indexOf(a)])return;a.sh.rotation.set(-1.15,0,-a.s*.12);a.el.rotation.set(-1.75,0,0)}; // a hand holding a blade stays down
 if(pose==='walk'){const w=Math.sin(t*5);L0.hip.rotation.x=w*.5;L1.hip.rotation.x=-w*.5;L0.knee.rotation.x=Math.max(0,w)*.9;L1.knee.rotation.x=Math.max(0,-w)*.9;
  A.sh.rotation.x+=-w*.4;B.sh.rotation.x+=w*.4;A.el.rotation.x-=.2;B.el.rotation.x-=.2;y=Math.abs(Math.cos(t*5))*.18;cw=.35}
 else if(pose==='run'){const w=Math.sin(t*8);L0.hip.rotation.x=w*.9;L1.hip.rotation.x=-w*.9;L0.knee.rotation.x=.3+Math.max(0,w)*1.3;L1.knee.rotation.x=.3+Math.max(0,-w)*1.3; // longer strides, arms pumping, leaning in
  A.sh.rotation.x+=-w*.9;B.sh.rotation.x+=w*.9;A.el.rotation.x=-1.4;B.el.rotation.x=-1.4;y=Math.abs(Math.cos(t*8))*.4;tilt=.22;cw=.5}
 else if(pose==='attack'){const p=(t*1.3)%1,a=p<.6?-2.4*Math.sin(p/.6*Math.PI/2):-2.4+2.9*Math.min(1,(p-.6)/.25);A.sh.rotation.x=-.25+a;A.el.rotation.x=-.5;L0.hip.rotation.x=.25;L1.hip.rotation.x=-.3;L0.knee.rotation.x=.3;cw=.1}
 else if(pose==='wave'){A.sh.rotation.set(0,0,-2.55);A.el.rotation.set(0,0,-.5+Math.sin(t*7)*.4)}
 else if(pose==='cheer'){const w=Math.sin(t*5);[A,B].forEach(a=>{a.sh.rotation.set(-2.9,0,a.s*.25);a.el.rotation.set(-.2,0,0)});y=Math.max(0,w)*.6;cw=.15}
 else if(pose==='dance'){const w=Math.sin(t*8);r.arms.forEach((a,i)=>{a.sh.rotation.set(0,0,a.s*(1.5+(i?-w:w)*.8));a.el.rotation.set(-.5,0,0)});
  r.legs.forEach((l,i)=>{const k=Math.max(0,i?-w:w);l.hip.rotation.x=-k*.45;l.knee.rotation.x=k*.9});r.neck.rotation.z=w*.15;y=Math.abs(w)*.35;sway=Math.sin(t*4)*.14;spin=Math.sin(t*2)*.6;cw=.2}
 else if(pose==='hurt'){const k=Math.sin(Math.PI*(t%.5)/.5);r.arms.forEach(a=>{a.sh.rotation.x-=.5*k;a.sh.rotation.z+=a.s*.6*k});r.legs.forEach(l=>{l.hip.rotation.x=-.2*k;l.knee.rotation.x=.4*k});r.neck.rotation.x=-.35*k;tilt=-.3*k;y=-.15*k}
 else if(pose==='bow'){const k=ease(1.6);tilt=.55*k;r.neck.rotation.x=.25*k;free.sh.rotation.set(-.7*k,0,-free.s*.45*k);free.el.rotation.x=-1.3*k}
 else if(pose==='point'){const k=ease(1.8);free.sh.rotation.set(-1.55*k,0,0);free.el.rotation.set(0,0,0);tilt=.08*k}
 else if(pose==='yes'){r.neck.rotation.x=Math.sin(t*13)*.35}
 else if(pose==='no'){r.neck.rotation.y=Math.sin(t*13)*.6}
 else if(pose==='laugh'){const w=Math.abs(Math.sin(t*14));r.arms.forEach(a=>{a.sh.rotation.z+=a.s*.25;a.el.rotation.x=-1});r.neck.rotation.x=-.4+w*.1;tilt=-.14;y=w*.18}
 else if(pose==='shrug'){const k=ease(1.6);r.arms.forEach(a=>{a.sh.rotation.set(-.2*k,0,a.s*(.1+.8*k));a.el.rotation.set(-1.2*k,0,a.s*.5*k)});r.neck.rotation.z=.25*k;y=.15*k}
 else if(pose==='facepalm'){toFace(free);r.neck.rotation.x=.35;tilt=.06}
 else if(pose==='jump'){const h=Math.sin(Math.PI*once(.9));r.arms.forEach(a=>a.sh.rotation.set(0,0,a.s*(.1+2.4*h)));r.legs.forEach(l=>{l.hip.rotation.x=-.4*h;l.knee.rotation.x=.8*h});y=h*3.5;cw=.3*h}
 else if(pose==='flex'){const k=ease(2.2),p=Math.sin(t*9)*.12;r.arms.forEach(a=>{a.sh.rotation.set(0,0,a.s*(.1+1.45*k));a.el.rotation.set(0,0,a.s*(1.6+p)*k)});r.neck.rotation.x=-.15*k;tilt=-.1*k}
 else if(r.spider&&(pose==='sit'||pose==='sleep')){y=-2.6; // it sinks between its legs
  if(pose==='sleep'){r.neck.rotation.set(.55,0,.3);r.arms.forEach(a=>{a.sh.rotation.set(-.35,0,a.s*.05);a.el.rotation.set(-.9,0,-a.s*.3)})}}
 else if(r.back&&(pose==='sit'||pose==='sleep')){ // a horse body rests on its belly with its legs folded under
  r.legs.forEach(l=>{l.hip.rotation.set(-1.45,0,l.s*.22);l.knee.rotation.x=2.9});y=1.85-hipY;
  if(pose==='sleep'){r.neck.rotation.set(.55,0,.3);r.arms.forEach(a=>{a.sh.rotation.set(-.35,0,a.s*.05);a.el.rotation.set(-.9,0,-a.s*.3)})}}
 else if(pose==='sit'){r.legs.forEach(l=>{l.hip.rotation.set(-1.5,0,l.s*.18);l.knee.rotation.x=.1});y=.9-hipY;z=-hipY*.35}
 else if(pose==='sleep'){tilt=-Math.PI/2;y=1.1;z=hipY*.9;r.arms.forEach(a=>a.sh.rotation.set(0,0,a.s*.25));r.neck.rotation.z=.3}
 else if(pose==='cry'){r.arms.forEach(toFace);r.neck.rotation.x=.4+Math.sin(t*14)*.04;tilt=.08;sway=Math.sin(t*14)*.025}
 else if(pose==='fart'){const k=Math.sin(Math.PI*Math.min(1,(t%1.4)/1.1));r.arms.forEach(a=>{a.sh.rotation.z+=a.s*.45*k});r.legs.forEach(l=>{l.hip.rotation.x=-.55*k;l.knee.rotation.x=1*k});r.neck.rotation.x=-.2*k;tilt=.25*k;y=-1*k}
 else{const w=Math.sin(t*1.6);A.sh.rotation.z+=-w*.02;B.sh.rotation.z+=w*.02}
 if(r.thrall&&(pose==='idle'||pose==='walk')){r.neck.rotation.set(.22,0,.24);r.arms.forEach((a,i)=>{if(!r.fwd[i]){a.sh.rotation.x-=.55;a.el.rotation.x-=.2}})} // sleepwalking
 if(r.guardian&&(pose==='idle'||pose==='walk')){const [R,L]=r.arms; // the tree form's guard: both hands on the sword, knees bent
  R.sh.rotation.set(-.5,0,-R.s*.2);R.el.rotation.set(-1.15,0,-R.s*.75);L.sh.rotation.set(-.6,0,-L.s*.15);L.el.rotation.set(-1.0,0,-L.s*.85);
  if(pose==='idle'){r.legs.forEach(l=>{l.hip.rotation.set(-.35,0,l.s*.2);l.knee.rotation.x=.7});y-=.8}}
 r.back?.forEach((b,i)=>{const l=r.legs[1-i];b.hip.rotation.set(l.hip.rotation.x,l.hip.rotation.y,-l.hip.rotation.z);b.knee.rotation.copy(l.knee.rotation)}); // diagonal pairs step together, splayed to their own side
 r.spider?.forEach(l=>{const {hip,knee}=r.legs[l.step];l.hip.rotation.set(0,l.turn-l.s*hip.rotation.x*.5,l.s*(Math.max(0,knee.rotation.x)*.22+(pose==='sit'||pose==='sleep'?.5:0)))}); // four legs step with each of the two hidden ones
 return{y,z,cw,tilt,sway,spin}}

// ---- minis for the table: a human about 1.15 squares tall ----
const SIZE = 1.15 / (68 * UPI), heroes = new Map();
// One geometry each for lit, glowing and gel faces; `at` places each mesh.
function bake(meshes, at) {
  const lit = [], glowing = [], sheer = [];
  for (const o of meshes) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), glows = o.material.isMeshBasicMaterial;
    g.deleteAttribute("uv");
    if (glows) { const c = o.material.color; g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3)); }
    (o.material.userData.gel ? sheer : glows ? glowing : lit).push(g.applyMatrix4(at(o)));
  }
  return [lit, glowing, sheer].map((list) => { if (!list.length) return null; const g = mergeGeometries(list); list.forEach((x) => x.dispose()); g.userData.shared = true; return g; });
}
// what a monster is built from
const kit = () => { jr = rng(11); return { grp, sph, cyl, cone, box, add, T, glow, gel, shade, random: rng, MM, GOLD }; };
// The playable Slime is the Slime monster itself, in the hero's colour and height, holding the hero's gear.
function slimeHero(hero) {
  const m = buildCreature(cleanCreature({ ...PRESETS.Slime, creature: "monster", skin: hero.skin, size: PRESETS.Slime.size * (hero.height || 1) }), kit());
  S = { ...hero }; refs = { orbs: [] };
  for (const [name, side] of [[hero.main, -1], [hero.off, 1]]) {
    const arm = name && name !== "none" && m.limbs.find((l) => l.kind === "arm" && l.side === side);
    if (!arm) continue;
    const g = item(name); g.scale.setScalar(0.5); g.position.set(...oozeHand(side, 1));
    if (!["shield", "towershield", "buckler", "book", "orb", "bow", "lute"].includes(name)) g.rotation.x = Math.PI / 2.6;
    arm.node.add(g);
  }
  return m;
}
// An upright monster is a Blockfolk figure wearing the monster's choices, so it walks, fights and waves like a hero.
function figureHero(c) {
  const bones = c.head === "skull", corpse = c.head === "zombie";
  if (c.folk !== "none" && !bones && !corpse) return { ...folkHero(c), grim: true, stern: c.stern, held: c.held };
  return { ...cleanHero({ race: "Human", cls: "Monk", style: corpse ? "cloth" : "bare", shoulders: "none", skin: c.skin, top: c.accent, bot: c.accent, trim: c.accent, head: bones ? "skull" : "heroic", torso: "heroic",
    arms: bones ? "bone" : c.arms === "claws" ? "claws" : "muscular", legs: bones ? "bone" : "normal", hair: "bald", main: c.main, off: c.off, hat: "none", cape: c.back,
    horns: { horns: "drag", spikes: "tief", antlers: "antlers" }[c.horns] || "none", tail: c.tail === "none" ? "none" : "tief", build: c.bulk, headSize: c.headSize, armLen: c.limbLen, legLen: c.limbLen }),
    eyeGlow: c.glow, grim: true, stern: c.stern, held: c.held };
}
// A skeleton's own bones, hung on the figure's joints so every pose still works. It crouches: knees out, back hunched,
// skull thrust forward, in what is left of its war gear.
function skeletonize(model, r, bone, cloth, eyes) {
  const old = [], dim = shade(bone, -0.2), dark = "#160d14", rust = "#6e4a36", iron = "#565a5e", leather = "#43281c";
  const held = (o) => !!o && (o.userData.gear || held(o.parent));
  model.traverse((o) => { if ((o.isMesh || o.isSprite) && !held(o)) old.push(o); });
  old.forEach((o) => o.removeFromParent());
  const rod = (p, a, b, t0, t1 = t0, hex = bone) => {
    const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), m = cyl(p, t1, t0, d.length(), hex, 0, 0, 0, 6);
    m.position.copy(from).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const [L] = r.legs, DROP = 1.25, hipY = L.hip.position.y - DROP, thigh = -L.knee.position.y, shin = L.hip.position.y - thigh - 0.55, top = r.neck.position.y - DROP;
  const LEAN = 0.3, lean = (y) => (y - hipY) * LEAN; // how far forward the back has curled at height y
  const chest = grp(model, 0, hipY, 0); chest.rotation.x = Math.atan(LEAN);

  for (let y = 0.4; y < top - hipY + 0.1; y += 0.44) { cyl(chest, 0.34, 0.38, 0.32, bone, 0, y, -0.5, 6); cone(chest, 0.16, 0.55, dim, 0, y, -0.95, 4).rotation.x = -Math.PI / 2; }
  // [height above the hips, half width, half depth, how far round toward the breastbone]
  for (const [h, rx, rz, stop] of [[4.6, 1.2, 0.82, 0.22], [4.08, 1.66, 1.05, 0.2], [3.56, 1.82, 1.15, 0.2], [3.04, 1.74, 1.12, 0.3], [2.52, 1.48, 1, 0.9]]) for (const side of [-1, 1]) {
    const pts = Array.from({ length: 7 }, (_, i) => { const a = Math.PI - (Math.PI - stop) * i / 6; return [side * rx * Math.sin(a), h - 0.5 * (i / 6) ** 2, rz * Math.cos(a) + rz - 0.6]; });
    for (let i = 0; i < 6; i++) rod(chest, pts[i], pts[i + 1], 0.19, 0.17);
  }
  rod(chest, [0, 4.5, 1.36], [0, 2.7, 1.42], 0.28, 0.16); // breastbone
  for (const side of [-1, 1]) {
    const wing = [[side * 0.25, 0.55, -0.55], [side * 1.25, 1.2, -0.3], [side * 1.45, 0.55, 0.3], [side * 0.25, -0.2, 0.45]];
    for (let i = 0; i < 3; i++) rod(chest, wing[i], wing[i + 1], 0.34, 0.26); // hip bone
    rod(model, [side * 0.3, hipY + 0.3, 0], [side * Math.abs(L.hip.position.x), hipY, 0], 0.3, 0.26);
  }
  box(chest, 0.7, 0.85, 0.36, dim, 0, 0.35, -0.5); // sacrum
  // a sword belt and torn strips of cloth
  cyl(chest, 1.42, 1.5, 0.5, leather, 0, 0.55, 0, 8).scale.z = 0.72; box(chest, 0.7, 0.6, 0.2, rust, 0, 0.55, 1.08);
  for (const [x, z, len, w] of [[0, 1.05, 2.7, 0.85], [-1.05, 0.75, 1.7, 0.6], [1.1, 0.7, 2.1, 0.65], [0, -1.05, 2.3, 1.1]]) {
    box(chest, w, len * 0.6, 0.09, cloth, x, 0.4 - len * 0.3, z);
    cone(chest, w * 0.5, len * 0.5, cloth, x + w * 0.1, 0.4 - len * 0.82, z, 3).rotation.z = Math.PI;
  }
  rod(chest, [-1.3, 4.7, 0.7], [1.2, 1.0, 1.3], 0.16, 0.16, leather); // a rotten baldric

  r.legs.forEach(({ hip, knee, s }) => {
    hip.position.x *= 1.4; hip.position.y = hipY;
    knee.position.set(s * 0.95, -thigh * 0.9, 1.75);
    const foot = [s * 0.45, -(hipY - 0.55 - thigh * 0.9), -1.5];
    sph(hip, 0.46, bone); rod(hip, [0, 0, 0], knee.position.toArray(), 0.32, 0.25); sph(knee, 0.46, bone); sph(knee, 0.24, dim, 0, 0, 0.42);
    rod(knee, [0, 0, 0], foot, 0.27, 0.18);
    const boot = foot.map((n, i) => n * [0.55, 0.55, 0.55][i]);
    rod(knee, boot, foot, 0.5, 0.42, leather); rod(knee, boot.map((n, i) => n * 0.92), boot, 0.6, 0.55, rust);
    box(knee, 0.85, 0.5, 1.5, leather, foot[0], foot[1] - 0.15, foot[2] + 0.4);
  });
  r.arms.forEach(({ sh, el, wr, s }) => {
    const upper = -el.position.y;
    sh.position.set(sh.position.x * 1.08, sh.position.y - DROP - 0.45, lean(sh.position.y - DROP));
    rod(model, [0, sh.position.y + 0.25, lean(sh.position.y) + 0.7], sh.position.toArray(), 0.22, 0.2); // collarbone
    el.position.set(s * 1.05, -upper * 0.9, -0.5);
    wr.position.set(-s * 0.1, -upper * 0.66, 1.75);
    const w = wr.position;
    sph(sh, 0.48, bone); rod(sh, [0, 0, 0], el.position.toArray(), 0.27, 0.22); sph(el, 0.34, bone);
    for (const x of [-0.17, 0.17]) rod(el, [x, 0, 0], [w.x + x, w.y, w.z], 0.14, 0.11);
    rod(el, [w.x * 0.45, w.y * 0.45, w.z * 0.45], [w.x * 0.85, w.y * 0.85, w.z * 0.85], 0.36, 0.34, leather); // a rotten bracer
    box(wr, 0.5, 0.45, 0.32, bone, 0, -0.25, 0);
    for (const x of [-0.18, 0, 0.18]) { rod(wr, [x, -0.4, 0], [x * 1.4, -0.95, 0.2], 0.09); rod(wr, [x * 1.4, -0.95, 0.2], [x * 1.4, -1.15, 0.55], 0.08, 0.03); }
    if (s > 0) { // one battered shoulder plate
      sph(sh, 1.05, rust, 0, 0.12, 0, 1.2, 0.75, 1.25, 8); sph(sh, 0.82, iron, s * 0.35, -0.35, 0, 1.1, 0.55, 1.2, 8);
      cone(sh, 0.24, 1, iron, s * 0.35, 1, 0, 4).rotation.z = -s * 0.45;
    }
  });
  r.neck.position.set(0, top - 0.45, lean(top) + 0.2);
  for (const y of [0.1, 0.4, 0.7]) cyl(r.neck, 0.28, 0.32, 0.26, bone, 0, y, -0.1, 6);
  const head = r.head; head.position.z += 0.45; head.rotation.set(0.14, 0, -0.1); // cocked, chin down
  sph(head, 1.06, bone, 0, 1.45, -0.12, 1, 0.92, 1.05, 8);
  for (const side of [-1, 1]) {
    box(head, 0.72, 0.24, 0.3, dim, side * 0.4, 1.36, 0.87).rotation.z = side * 0.42; // scowling brow
    sph(head, 0.31, glow(dark), side * 0.4, 1.06, 0.83, 1.15, 0.8, 0.45, 8).rotation.z = side * 0.35;
    sph(head, 0.085, glow(eyes), side * 0.34, 1.02, 1);
    box(head, 0.3, 0.3, 0.45, bone, side * 0.64, 0.72, 0.52).rotation.y = side * 0.4; // cheekbone
    box(head, 0.18, 0.95, 0.34, dim, side * 0.66, 0.22, 0.12).rotation.x = -0.15; // hinge of the jaw
    cone(head, 0.07, 0.4, "#e8dfc0", side * 0.3, 0.4, 0.86, 4).rotation.z = Math.PI; // fangs
    cone(head, 0.065, 0.3, "#e8dfc0", side * 0.27, -0.14, 0.92, 4);
  }
  cone(head, 0.15, 0.3, glow(dark), 0, 0.77, 0.9, 3);
  box(head, 0.95, 0.34, 0.6, bone, 0, 0.66, 0.46); box(head, 0.82, 0.62, 0.45, glow(dark), 0, 0.2, 0.36); // muzzle and a gaping mouth
  box(head, 0.92, 0.22, 0.66, dim, 0, -0.34, 0.54).rotation.x = 0.1; // dropped jaw
  for (let i = -2; i <= 2; i++) { box(head, 0.11, 0.17, 0.08, "#e8dfc0", i * 0.14, 0.46, 0.77); if (i % 2 === 0) box(head, 0.11, 0.15, 0.08, "#e8dfc0", i * 0.13, -0.2, 0.86); }
  // a dented iron cap, knocked askew
  const cap = grp(head, 0, 1.78, -0.15); cap.rotation.set(-0.12, 0, 0.16);
  add(cap, new THREE.SphereGeometry(1.14, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.46), iron);
  cyl(cap, 1.17, 1.2, 0.26, rust, 0, 0.14, 0, 8); box(cap, 0.17, 0.75, 0.14, rust, 0, -0.2, 1.14);
}
// A walking corpse: arms reaching, head lolling, jaw hung open, shirt torn down to the ribs.
function zombify(r, skin, cloth, eyes) {
  const rot = shade(skin, -0.3), dark = "#1c1016", bone = "#cdc2a0", gore = "#5e1f22", X = new THREE.Vector3(1, 0, 0);
  // turn what hangs on a joint about that joint, leaving the joint itself free for the pose
  const raise = (joint, angle, keep) => joint.children.forEach((o) => { o.position.applyAxisAngle(X, angle); if (o !== keep) o.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(X, angle)); });
  r.arms.forEach(({ sh, el }, i) => { const angle = i ? -0.95 : -1.35; raise(sh, angle, el); raise(el, angle); });

  const head = r.head, old = [];
  head.traverse((o) => { if (o.isMesh || o.isSprite) old.push(o); }); old.forEach((o) => o.removeFromParent());
  r.neck.position.z += 0.45; r.neck.position.y -= 0.25; head.rotation.set(0.18, 0, 0.32);
  sph(head, 1, skin, 0, 1.36, -0.08, 1, 0.98, 1, 8);
  box(head, 1.25, 0.55, 0.8, skin, 0, 0.78, 0.32); box(head, 0.75, 0.5, 0.45, glow(dark), 0.04, 0.34, 0.42); // cheeks and a slack mouth
  box(head, 0.92, 0.24, 0.72, rot, 0.08, 0.02, 0.45).rotation.z = -0.12; // the jaw, hanging crooked
  for (const [x, y] of [[-0.24, 0.5], [0.02, 0.52], [0.3, 0.48], [-0.14, 0.17], [0.22, 0.14]]) box(head, 0.11, 0.16, 0.08, bone, x, y, 0.76);
  for (const side of [-1, 1]) {
    box(head, 0.72, 0.24, 0.3, rot, side * 0.4, 1.38, 0.82).rotation.z = side * 0.3; // heavy brow
    sph(head, 0.3, glow(dark), side * 0.39, 1.08, 0.8, 1.1, 0.75, 0.45, 8); sph(head, side < 0 ? 0.075 : 0.05, glow(eyes), side * 0.37, 1.06, 0.95);
  }
  cone(head, 0.13, 0.25, rot, 0, 0.84, 0.92, 3);
  sph(head, 0.36, gore, 0.62, 1.8, 0.28, 1, 0.6, 1); sph(head, 0.2, bone, 0.68, 1.85, 0.4, 1, 0.6, 1); // a split in the skull
  for (const [x, y, z] of [[-0.55, 2.15, -0.1], [-0.2, 2.32, -0.35], [-0.75, 1.75, -0.5], [0.15, 2.2, -0.6]]) cone(head, 0.16, 0.7, "#2e2a22", x, y, z, 3).rotation.z = 0.4; // what is left of the hair

  const hipY = r.legs[0].hip.position.y, body = r.neck.parent;
  sph(body, 0.62, gore, -0.75, hipY + 2.7, 0.78, 1, 1.25, 0.35);
  for (let i = 0; i < 3; i++) box(body, 0.9, 0.14, 0.14, bone, -0.78, hipY + 2.3 + i * 0.4, 1.02).rotation.z = 0.15;
  for (const [x, z, len] of [[-0.9, 0.95, 1.6], [-0.2, 1.05, 0.9], [0.8, 0.95, 2], [0.2, -0.9, 1.4], [-1, -0.75, 1]]) cone(body, 0.36, len, cloth, x, hipY + 0.2 - len / 2, z, 3).rotation.z = Math.PI;
}
// What a monster is made of. Recoloured in two tones that keep the light and dark of the original; eyes are left alone.
const STUFF = { stone: ["#45454c", "#bdbab0"], metal: ["#333b49", "#dde5ee"], wood: ["#3f2410", "#bd8a52"], water: ["#0f4a78", "#8fe0ff"], ghost: ["#6f98a8", "#f2ffff"] };
function surface(model, material) {
  if (!material || material === "flesh") return;
  const meshes = [];
  model.updateMatrixWorld(true);
  model.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) meshes.push(o); });
  const box = new THREE.Box3().setFromObject(model), at = new THREE.Vector3(), c = new THREE.Color();
  for (const o of meshes) {
    if (material === "fire") { // glows, darkest at the feet
      const up = (o.getWorldPosition(at).y + (o.geometry.computeBoundingBox(), o.geometry.boundingBox.getCenter(new THREE.Vector3()).y) * o.scale.y - box.min.y) / (box.max.y - box.min.y || 1);
      o.material = glow(up < 0.3 ? "#d8321a" : up < 0.65 ? "#ff7a1a" : up < 0.85 ? "#ffaa2a" : "#ffd84a");
      continue;
    }
    if (STUFF[material]) {
      const [deep, high] = STUFF[material].map(lin);
      o.geometry = o.geometry.clone();
      const a = o.geometry.attributes.color;
      for (let i = 0; i < a.count; i++) { c.copy(deep).lerp(high, Math.min(1, Math.sqrt(0.3 * a.getX(i) + 0.6 * a.getY(i) + 0.1 * a.getZ(i)))); a.setXYZ(i, c.r, c.g, c.b); }
    }
    if (material === "water" || material === "ghost" || material === "gel") gel(o);
  }
}
// A figure built once: merged whole for standing still, and merged per joint for moving.
function template(hero) {
  const key = JSON.stringify(hero);
  if (heroes.has(key)) return heroes.get(key);
  const upright = hero.creature && hero.body === "figure", size = upright ? hero.size : 1;
  const beast = hero.creature && !upright ? buildCreature(hero, kit()) : hero.race === "Slime" ? slimeHero(hero) : null, { model, refs: r } = beast ? { model: beast.model, refs: {} } : buildHero(upright ? figureHero(hero) : hero);
  if (upright && hero.head === "skull") skeletonize(model, r, hero.skin, hero.accent, hero.glow);
  if (upright && hero.head === "zombie") zombify(r, hero.skin, hero.accent, hero.glow);
  if (hero.creature) surface(model, hero.material);
  if (beast) model.scale.setScalar(beast.sc); else { const { y } = applyPose(r, "idle", 0); if (r.guardian) model.position.y = y * r.sc; } // bent knees: drop to stay on the ground
  if (size !== 1) model.scale.multiplyScalar(size);
  model.updateMatrixWorld(true);
  const joints = beast ? [model, ...beast.limbs.map((l) => l.node)] : [model, ...r.legs.flatMap((l) => [l.hip, l.knee]), ...r.arms.flatMap((a) => [a.sh, a.el]), r.neck, ...(r.back || []).flatMap((l) => [l.hip, l.knee]), ...(r.spider || []).map((l) => l.hip)], owned = joints.map(() => []), all = [], live = new Map(); // live: groups marked userData.live stay separate so they can move
  model.traverse((o) => { if (!o.isMesh) return; let p = o, own = null; while (!joints.includes(p)) { if (p.userData.live) own = p; p = p.parent; } if (own) live.set(own, [...(live.get(own) || []), o]); else owned[joints.indexOf(p)].push(o); all.push(o); });
  const fit = new THREE.Matrix4().makeScale(SIZE, SIZE, SIZE);
  const out = {
    creature: beast && { limbs: beast.limbs.map(({ kind, side, phase, node }) => ({ kind, side, phase, rest: node.rotation.clone() })), floating: beast.floating, aura: beast.aura },
    height: (beast ? beast.height : r.H * size) * SIZE, sc: beast ? beast.sc : r.sc * size, fwd: r.fwd, thrall: r.thrall, guardian: r.guardian, spider: r.spider?.map(({ s, turn, step }) => ({ s, turn, step })), pulse: !beast && hero.crystal && '#2fbfff', sides: beast ? [] : r.arms.map((a) => a.s),
    still: bake(owned.flat(), (o) => fit.clone().multiply(o.matrixWorld)),
    live: [...live].map(([g, meshes]) => { let j = g; while (!joints.includes(j)) j = j.parent; const inv = g.matrixWorld.clone().invert();
      return { move: g.userData.live, joint: joints.indexOf(j), stand: fit.clone().multiply(g.matrixWorld), hang: j.matrixWorld.clone().invert().multiply(g.matrixWorld), parts: bake(meshes, (o) => inv.clone().multiply(o.matrixWorld)) }; }),
    nodes: joints.map((j, i) => { const back = j.matrixWorld.clone().invert(); return { parent: joints.indexOf(j.parent), position: j.position.clone(), rotation: j.rotation.clone(), parts: bake(owned[i], (o) => back.clone().multiply(o.matrixWorld)) }; }),
  };
  all.forEach((o) => o.geometry.dispose());
  heroes.set(key, out);
  return out;
}
// A creator redraws on every slider step, so it frees the figure it replaces. The table keeps its figures.
export function forgetMini(hero) {
  const key = JSON.stringify(hero), m = heroes.get(key);
  if (!m) return;
  [m.still, ...m.nodes.map((n) => n.parts), ...m.live.map((l) => l.parts)].flat().forEach((g) => g?.dispose());
  heroes.delete(key);
}
// hover(seconds), when not null, moves what is alive on a standing figure.
// looks: the [lit, glowing] materials. pose(null) shows the cheap still figure; pose(name, seconds) the jointed one.
export function makeMini(hero, looks) {
  const m = template(hero), group = new THREE.Group();
  let sheer = null;
  const dress = (into, parts) => { parts.forEach((g, k) => { if (g) into.add(new THREE.Mesh(g, k < 2 ? looks[k] : sheer ||= Object.assign(looks[0].clone(), { transparent: true, roughness: 0.25, opacity: 0.85 * (looks[0].opacity ?? 1) }))); }); return into; };
  const still = dress(new THREE.Group(), m.still), nodes = m.nodes.map((n) => dress(new THREE.Group(), n.parts)), rig = nodes[0];
  m.nodes.forEach((n, i) => { if (!i) return; nodes[i].position.copy(n.position); nodes[i].rotation.copy(n.rotation); nodes[n.parent].add(nodes[i]); });
  const moving = m.live.flatMap(({ move, joint, stand, hang, parts }) => [[still, stand], [nodes[joint], hang]].map(([into, at]) => {
    const hold = new THREE.Group(), part = dress(new THREE.Group(), parts); hold.matrixAutoUpdate = false; hold.matrix.copy(at); hold.add(part); into.add(hold);
    part.visible = !move.frame;
    return { part, ...move };
  }));
  const bob = new THREE.Group();   // what floats
  rig.scale.setScalar(m.sc * SIZE); rig.visible = false; bob.add(still, rig); group.add(bob);
  const [, h0, k0, h1, k1, s0, e0, s1, e1, neck, h2, k2, h3, k3] = nodes, limbs = { neck, fwd: m.fwd, thrall: m.thrall, guardian: m.guardian, spider: m.spider?.map((l, i) => ({ ...l, hip: nodes[10 + i] })), back: h3 && !m.creature && !m.spider ? [{ hip: h2, knee: k2 }, { hip: h3, knee: k3 }] : null, legs: [{ hip: h0, knee: k0, s: -1 }, { hip: h1, knee: k1, s: 1 }], arms: [{ sh: s0, el: e0, s: m.sides[0] }, { sh: s1, el: e1, s: m.sides[1] }] };
  let acted = false; // by act, which also moves and scales limbs
  const pose = (name, t) => {
    if (acted) { acted = false; m.nodes.forEach((n, i) => { if (i) { nodes[i].scale.setScalar(1); nodes[i].position.copy(n.position); } }); }
    still.visible = !name; rig.visible = !!name; if (!name) return;
    const body = m.creature ? moveCreature(m.creature.limbs.map((l, i) => ({ ...l, node: nodes[i + 1] })), name, t) : applyPose(limbs, name, t); rig.position.set(0, body.y * m.sc * SIZE, body.z * m.sc * SIZE); rig.rotation.set(body.tilt, body.spin, body.sway);
  };
  // A recorded motion (GeezAPI/motions): how each part is turned, so it fits any proportions. False when this body can not do it.
  const parts = [neck, s0, e0, s1, e1, h0, k0, h1, k1], above = [-1, -1, 1, -1, 3, -1, 5, -1, 7], turns = Array.from({ length: 10 }, () => new THREE.Quaternion()), next = new THREE.Quaternion(), hip = new THREE.Vector3(), unit = m.sc * SIZE;
  const motion = (clip, t) => {
    if (m.creature || m.spider || h3 || hero.legs === "fish") return false;
    const n = clip.frames.length, at = clip.loop ? (t / clip.secs * n) % n : Math.min(t / clip.secs, 1) * (n - 1), i = Math.floor(at), a = clip.frames[i], b = clip.frames[clip.loop ? (i + 1) % n : Math.min(i + 1, n - 1)], f = at - i;
    still.visible = false; rig.visible = true; turns.forEach((q, j) => q.fromArray(a, 3 + j * 4).slerp(next.fromArray(b, 3 + j * 4), f)); // body, head, then upper and lower: right arm, left arm, right leg, left leg
    parts.forEach((p, j) => p.quaternion.copy(turns[above[j] + 1]).invert().multiply(turns[j + 1]));
    hip.set(0, h0.position.y, 0); const high = hip.y, shift = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f); // the body turns around the hips
    rig.quaternion.copy(turns[0]); rig.position.set(shift[0] * high, high + shift[1] * high, shift[2] * high).sub(hip.applyQuaternion(turns[0])).multiplyScalar(unit);
    return true;
  };
  // A beast's own way to fight (api/moves.js beastPose): limbs turned on top of its idle. Its legs do not bend, so the body sinks or lifts until the lowest foot is on the ground.
  const own = nodes.slice(1), legs = m.creature ? m.creature.limbs.flatMap((l, i) => l.kind === "leg" ? [own[i]] : []) : [], tall = legs.length ? Math.max(...legs.map((n) => n.position.y)) : m.height / SIZE / m.sc * 0.4, broad = legs.length ? Math.max(...legs.map((n) => Math.abs(n.position.x))) * 1.6 : 2.5, foot = new THREE.Vector3(), PART = { arm: "arm", head: "head", tail: "tail", wing: "wing", feeler: "feeler", tentacle: "feeler" };
  const act = (p, t) => {
    if (!m.creature) return false;
    pose("idle", t); acted = true; const swarm = m.creature.limbs.every((l) => l.kind === "mote"), over = Math.abs(p.sway) > 0.8 && legs.length > 4, roll = swarm ? 0 : p.sway; // many legs: it dies on its back
    const curl = over ? Math.min(1, (Math.abs(p.sway) - 0.8) / 0.6) : 0, sway = roll * (1 + curl);
    m.creature.limbs.forEach((l, i) => {
      const n = own[i], front = l.kind === "leg" && n.position.z > 0.1, add = (v, k = 1) => { n.rotation.x += v[0] * k; n.rotation.y += v[1] * l.side * k; n.rotation.z += v[2] * l.side * k; };
      if (l.kind === "leg") { add(front ? p.front : p.hind, legs.length > 4 ? 0.8 : 1); if (front && l.side === -p.side) add(p.paw); if (curl) n.rotation.z += l.side * curl * 0.9; }
      else if (l.kind === "mote") { const heap = Math.max(0, 1 - p.spread), gone = Math.min(1, Math.abs(p.sway)); n.scale.setScalar(Math.max(0.01, Math.max(0.75, p.spread) * (i % 2 ? 1 - gone : 1 - gone * 0.3))); n.position.y = m.nodes[i + 1].position.y + heap * i * 2.4 - gone * 0.15; n.rotation.y += heap * t * 9; } // they climb on each other; beaten, most of them run
      else if (PART[l.kind]) { add(p[PART[l.kind]]); if (l.kind === "arm" && l.side === -p.side) add(p.fist); }
    });
    rig.rotation.set(p.tilt, p.spin, sway); rig.position.set(0, 0, 0); rig.updateMatrix(); const R = rig.quaternion; let low = Infinity, shift = 0, weight = 0;
    for (const n of legs) {
      foot.set(0, -n.position.y, 0).applyQuaternion(n.quaternion).add(n.position).applyQuaternion(R); low = Math.min(low, foot.y);
      const w = Math.max(0.02, 0.5 + (n.position.z > 0.1 ? 1 : -1) * p.tilt * 4); shift += (foot.z - n.position.z) * w; weight += w; // the feet that carry it stay where they are
    }
    if (!legs.length || Math.abs(sway) > 0.4) for (const x of [-broad, broad]) low = Math.min(low, foot.set(x, legs.length ? tall : m.creature.floating ? 0 : swarm ? 0 : 0.5, 0).applyQuaternion(R).y);
    if (curl) low = Math.min(low, -curl * m.height / SIZE / m.sc * 0.95);
    rig.position.set(0, (p.hop * tall - (swarm || m.creature.floating ? 0 : low)) * unit, (p.ahead * tall - (weight ? shift / weight : 0)) * unit);
    return true;
  };
  // Arms and head only, for a body whose legs a recorded motion can not drive.
  const upper = (clip, t) => { if (m.creature) return false; const n = clip.frames.length, a = clip.frames[Math.min(n - 1, Math.floor(t / clip.secs * n))]; turns.forEach((q, j) => q.fromArray(a, 3 + j * 4)); for (let j = 0; j < 5; j++) parts[j].quaternion.copy(turns[above[j] + 1]).invert().multiply(turns[j + 1]); return true; };
  // From the pose shown last to this one, a part of the way at a time. k: 1 is at once.
  const was = nodes.map(() => [new THREE.Quaternion(), new THREE.Vector3(), 1]); let known = false;
  const settle = (k) => { nodes.forEach((n, i) => { const [q, v, s] = was[i]; if (known) { n.quaternion.copy(next.copy(q).slerp(n.quaternion, k)); n.position.lerpVectors(v, n.position, k); if (i) n.scale.setScalar(s + (n.scale.x - s) * k); } q.copy(n.quaternion); v.copy(n.position); was[i][2] = n.scale.x; }); known = true; };
  // where a hand is, in the world. side: 0 right, 1 left
  const hand = (side, to = new THREE.Vector3()) => { const n = m.creature ? own[m.creature.limbs.findIndex((l) => l.kind === "arm" && l.side === (side ? 1 : -1))] || own[m.creature.limbs.findIndex((l) => l.kind === "head")] : side ? e1 : e0; group.updateWorldMatrix(true, true); return (n || rig).localToWorld(to.set(0, m.creature ? -1.5 : -2.2, m.creature ? 1.5 : 0.2)); };
  if (m.creature?.aura) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: m.creature.aura, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.4 * (looks[0].opacity ?? 1), depthWrite: false }));
    halo.position.y = m.height * 0.55; halo.scale.setScalar(m.height * 1.7); halo.raycast = () => {}; bob.add(halo);
  }
  let core = null; // a figure lit from within: its own material brightens and a halo swells with it (looks must be this figure's own)
  const solid = looks[0].opacity ?? 1;
  if (m.pulse) {
    looks[0].transparent = true; looks[0].opacity = solid * 0.6; // and you can see into it
    core = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: m.pulse, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.3, depthWrite: false }));
    core.position.y = m.height * 0.5; core.scale.set(m.height * 0.9, m.height * 1.35, 1); core.raycast = () => {}; bob.add(core); looks[0].emissive.set(m.pulse).multiplyScalar(0.25);
  }
  return { group, height: m.height, pose, motion, act, upper, settle, hand, hover: m.creature?.floating || moving.length || core ? (t) => {
    if (m.creature?.floating) bob.position.y = Math.sin(t * 2.2) * 0.05;
    if (core) { const k = 0.5 + 0.5 * Math.sin(t * 2.8); looks[0].emissive.set(m.pulse).multiplyScalar(0.08 + 0.7 * k * k); core.material.opacity = (0.12 + 0.5 * k * k) * solid; core.scale.set(m.height * (0.8 + 0.25 * k), m.height * (1.25 + 0.2 * k), 1); }
    for (const { part, sway, flick, zap, frame } of moving)
      if (frame !== undefined) part.visible = frame === Math.floor(t * 14) % 3;
      else if (zap !== undefined) part.visible = !t || Math.sin(t * 17 + zap * 2.4) + Math.sin(t * 29 + zap * 5) > 0;
      else if (flick === undefined) part.rotation.set(Math.sin(t * 2.1 + sway * 1.7) * 0.14, 0, Math.sin(t * 1.6 + sway * 2.3) * 0.18);
      else part.scale.y = 0.45 + 0.8 * Math.abs(Math.sin(t * 5 + flick * 2.1));
  } : null };
}
