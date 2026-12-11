import {EchoDialogue} from './echo-dialogue.js';
import {PlayerModel,EchoAdapter} from './player-model.js';
import {EchoFallback} from './echo-policy.js';
import {TrainingReplay} from './training/viewer-controller.js';
import {DeployedPolicy} from './training/deployment.js';
import {Campaign,LEVELS,LevelPolicy} from './campaign.js';
import {Recorder} from './recording.js';
import * as T from './vendor/three.module.js';
import {movementFromCamera} from './controls.js';
import {createWorld,step,observation,BotPolicy,PILLARS,clamp,distance} from './combat.js';
const $=id=>document.getElementById(id),canvas=$('world');
let renderer;try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){$('loading').textContent='WebGL is unavailable. Please enable hardware acceleration and reload.';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
const scene=new T.Scene();scene.background=new T.Color(0x060f19);scene.fog=new T.FogExp2(0x081420,.014);const camera=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,220);
scene.add(new T.HemisphereLight(0xa2e6ff,0x11121b,2.2));const moon=new T.DirectionalLight(0x98c9ff,3.5);moon.position.set(-15,30,12);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);Object.assign(moon.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:90});moon.shadow.bias=-.0003;scene.add(moon);
scene.add(new T.AmbientLight(0xa9c8da,1.8)); const fill=new T.DirectionalLight(0x8edfd7,2.5); fill.position.set(12,12,25); scene.add(fill); const tealLight=new T.PointLight(0x29ffcb,110,35,2);tealLight.position.set(0,7,2);scene.add(tealLight);const redLight=new T.PointLight(0xff4655,100,35,2);redLight.position.set(5,7,-12);scene.add(redLight);
const mat=(color,metalness=.25,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness});const dark=mat(0x182832),edge=mat(0x334752),black=mat(0x080f17),silver=mat(0x67848b,.8,.3);const glow=(color,intensity=2)=>new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:intensity,roughness:.35});const cyan=glow(0x54ffd5),coral=glow(0xff536c),white=glow(0xc7fff3,1.6);
function mesh(geometry,material,x=0,y=0,z=0,parent=scene){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function box(w,h,d,m,x,y,z,parent){return mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent);}
function ring(r,t,m,y=0,parent=scene){const o=mesh(new T.TorusGeometry(r,t,8,128),m,0,y,0,parent);o.rotation.x=Math.PI/2;return o;}
mesh(new T.CylinderGeometry(18.5,19,1,96),dark,0,-.6,0);mesh(new T.CylinderGeometry(19,18.4,.4,96),black,0,-1.3,0);ring(18.3,.055,cyan,.03);ring(18.9,.07,coral,-.8);ring(3,.025,silver,.01);ring(2.2,.035,cyan,.025);
const floorLines=new T.Group();scene.add(floorLines);for(let i=-16;i<=16;i+=2){const l=2*Math.sqrt(18*18-i*i);box(.018,.012,l,edge,i,-.075,0,floorLines);box(l,.012,.018,edge,0,-.07,i,floorLines);}
for(let i=0;i<48;i++){const a=i*Math.PI/24;const m=box(.05,.02,i%4===0?.7:.25,i%4===0?cyan:silver,Math.sin(a)*17.6,.02,Math.cos(a)*17.6);m.rotation.y=a;}
for(const [x,z]of PILLARS){mesh(new T.CylinderGeometry(1.55,1.8,.3,6),black,x,.15,z);box(2.05,3.8,2.05,dark,x,2,z);box(2.2,.18,2.2,edge,x,3.9,z);for(const k of [-1,1]){box(.04,2.9,.04,cyan,x+k*1.035,2.2,z+1.04);box(.04,2.9,.04,cyan,x+k*1.035,2.2,z-1.04);}box(1.4,.035,1.4,cyan,x,4.01,z);}
for(let i=0;i<12;i++){let a=i*Math.PI/6,x=Math.sin(a)*19.6,z=Math.cos(a)*19.6;const g=new T.Group();g.position.set(x,0,z);g.rotation.y=a;scene.add(g);box(1.5,1.6,1.8,dark,0,.25,0,g);box(1.6,.06,.1,cyan,0,1.05,-.9,g);box(.15,4,.4,edge,-.8,-2,0,g);}
const core=new T.Group();scene.add(core);const coreOrb=mesh(new T.OctahedronGeometry(.5),cyan,0,1,0,core);const coreRing=ring(.8,.025,cyan,1,core);coreRing.rotation.x=.8;
// Distant orbital architecture: a geometric skyline suspended below the arena.
let seed=83;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
for(let i=0;i<85;i++){const a=rand()*Math.PI*2,r=55+rand()*70,h=8+rand()*45,w=3+rand()*7,x=Math.sin(a)*r,z=Math.cos(a)*r;box(w,h,w,rand()>.5?dark:black,x,h/2-26,z);for(let j=0;j<3;j++)box(.04,h*.65,.04,j===0?cyan:edge,x-w/2-.02,h/2-24,z+(j-1)*w*.3);if(i%5===0)box(w+.1,.07,w+.1,coral,x,h-26,z);}
const arch=new T.Group();scene.add(arch);arch.position.set(0,-5,-52);const hoop=mesh(new T.TorusGeometry(29,.5,8,100,Math.PI*1.65),edge,0,0,0,arch);hoop.rotation.z=-.2;const hoopLight=mesh(new T.TorusGeometry(28.4,.09,5,100,Math.PI*1.65),cyan,0,0,.1,arch);hoopLight.rotation.z=-.2;
const stars=new Float32Array(600*3);for(let i=0;i<600;i++){stars[i*3]=(rand()-.5)*220;stars[i*3+1]=15+rand()*90;stars[i*3+2]=(rand()-.5)*220;}const starGeo=new T.BufferGeometry();starGeo.setAttribute('position',new T.BufferAttribute(stars,3));scene.add(new T.Points(starGeo,new T.PointsMaterial({color:0x8bb4c8,size:.12,transparent:true,opacity:.55})));
function makeFighter(id){
 const g=new T.Group(),rig=new T.Group();g.add(rig);scene.add(g);
 const armor=mat(id?0x583549:0x386575,.35,.32),trim=mat(id?0xb57889:0xadcbd0,.55,.3),em=id?coral:cyan;
 const joint=(parent,x,y,z)=>{const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o;};
 const plate=(w,h,d,x,y,z,parent,m=armor)=>{const o=box(w,h,d,m,x,y,z,parent);return o;};
 const bevel=(r1,r2,h,x,y,z,parent,m=armor)=>mesh(new T.CylinderGeometry(r1,r2,h,6),m,x,y,z,parent);
 const hips=joint(rig,0,.94,0),torso=joint(hips,0,.22,0);
 bevel(.35,.27,.3,0,0,0,hips,black);plate(.64,.13,.44,0,.06,0,hips,trim);
 for(const side of [-1,1]){const skirt=plate(.26,.33,.18,side*.34,-.08,-.04,hips);skirt.rotation.z=side*.2;}
 const chest=bevel(.48,.33,.66,0,.36,0,torso);chest.scale.z=.65;
 plate(.32,.37,.055,0,.41,.29,torso,black);
 const reactor=mesh(new T.OctahedronGeometry(.12),em,0,.42,.34,torso);reactor.scale.y=1.45;
 for(const side of [-1,1]){const collar=plate(.36,.12,.36,side*.22,.69,.01,torso,trim);collar.rotation.z=side*.2;plate(.035,.35,.035,side*.29,.32,.25,torso,em);}
 // Layered spine, vents and twin thruster housings make the rear view readable.
 plate(.29,.5,.18,0,.36,-.31,torso,black);
 for(let j=0;j<4;j++)plate(.22,.055,.06,0,.17+j*.11,-.415,torso,j===2?em:trim);
 for(const side of [-1,1]){bevel(.1,.13,.38,side*.3,.31,-.32,torso,trim);mesh(new T.SphereGeometry(.085,8,6),em,side*.3,.1,-.32,torso);}
 const head=joint(torso,0,.86,0);bevel(.12,.15,.18,0,-.08,0,head,black);
 const helmet=mesh(new T.IcosahedronGeometry(.31,1),armor,0,.15,0,head);helmet.scale.set(.91,1.1,.92);
 const mask=plate(.43,.17,.12,0,.17,.235,head,black);mask.rotation.x=-.12;
 for(const side of [-1,1]){const eye=plate(.19,.047,.035,side*.105,.19,.306,head,em);eye.rotation.z=side*.16;plate(.075,.2,.17,side*.235,.06,.16,head,trim);}
 const crest=plate(.075,.16,.34,0,.44,-.02,head,trim);crest.rotation.x=-.15;
 if(id){for(const side of [-1,1]){const fin=plate(.075,.32,.14,side*.24,.38,-.05,head,armor);fin.rotation.z=-side*.4;}}
 const legs=[],knees=[],feet=[],arms=[],elbows=[];
 for(const side of [-1,1]){
  const leg=joint(hips,side*.235,-.04,0),knee=joint(leg,0,-.43,0),foot=joint(knee,0,-.4,0);
  bevel(.155,.115,.37,0,-.2,0,leg);bevel(.1,.12,.36,0,-.18,0,knee,black);
  plate(.22,.19,.13,0,.015,.15,knee,trim);plate(.16,.29,.11,0,-.18,.1,knee);
  plate(.035,.2,.025,side*.07,-.17,.17,knee,em);
  plate(.25,.15,.42,0,-.035,.1,foot);plate(.26,.04,.43,0,-.12,.1,foot,black);
  legs.push(leg);knees.push(knee);feet.push(foot);
  const arm=joint(torso,side*.5,.61,0),elbow=joint(arm,0,-.34,0);
  const shoulder=mesh(new T.IcosahedronGeometry(.27,0),armor,0,-.025,0,arm);shoulder.scale.set(1.25,.75,1.05);
  plate(.28,.04,.26,0,.13,0,arm,trim);plate(.18,.025,.09,0,.155,.03,arm,em);
  bevel(.105,.09,.29,0,-.19,0,arm,black);bevel(.15,.11,.3,0,-.16,0,elbow);
  plate(.035,.2,.035,side*.12,-.15,.09,elbow,em);mesh(new T.IcosahedronGeometry(.12,0),black,0,-.34,0,elbow);
  arms.push(arm);elbows.push(elbow);
 }
 const sword=joint(elbows[1],0,-.34,.06);
 plate(.11,.11,.35,0,0,.04,sword,black);plate(.43,.08,.12,0,0,.22,sword,trim);
 const blade=plate(.16,.045,1.48,0,0,1,sword,em);const tip=mesh(new T.ConeGeometry(.1,.28,4),em,0,0,1.87,sword);tip.rotation.x=Math.PI/2;
 plate(.04,.055,1.43,0,.01,1,sword,white);
 const trail=mesh(new T.PlaneGeometry(1.3,1.7),new T.MeshBasicMaterial({color:id?0xff557e:0x5dffe2,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false}),0,0,1,sword);trail.rotation.x=Math.PI/2;
 // A split energy scarf follows motion without obscuring the player silhouette.
 const ribbons=[];for(const side of [-1,1]){const ribbon=joint(torso,side*.12,.66,-.27);plate(.19,.62,.028,0,-.29,0,ribbon,armor);plate(.025,.49,.033,side*.055,-.29,-.02,ribbon,em);ribbons.push(ribbon);}
 const shield=mesh(new T.SphereGeometry(1.3,24,16),new T.MeshBasicMaterial({color:id?0xff6c88:0x66ffdd,transparent:true,opacity:.16,wireframe:true}),0,1.1,0,g);shield.visible=false;
 const base=ring(.7,.02,em,.035,g);
 return{g,rig,hips,torso,head,legs,knees,feet,arms,elbows,ribbons,trail,reactor,shield,base,last:new T.Vector3(),speed:0,phase:0,air:false,land:0,initialized:false};
}
function animateFighter(a,f,dt,i){
 const blend=1-Math.exp(-dt*14),smooth=(o,k,v)=>o[k]=T.MathUtils.lerp(o[k],v,blend);
 const dx=a.initialized?f.x-a.last.x:0,dz=a.initialized?f.z-a.last.z:0;
 a.initialized=true;a.last.set(f.x,f.y,f.z);
 const rawSpeed=Math.hypot(dx,dz)/Math.max(dt,.001);a.speed=T.MathUtils.lerp(a.speed,Math.min(rawSpeed,10),blend);
 const run=clamp(a.speed/8,0,1),forward=(dx*Math.sin(f.yaw)+dz*Math.cos(f.yaw))/Math.max(dt,.001),side=(dx*Math.cos(f.yaw)-dz*Math.sin(f.yaw))/Math.max(dt,.001);
 a.phase+=dt*(3+a.speed*1.6);const swing=Math.sin(a.phase),air=f.y>.03,dash=f.dashTime>0,attack=f.windup>0,hit=f.stun>0;
 if(a.air&&!air){a.land=1;shock(f.x,f.z,i?coral:cyan);}a.air=air;a.land=Math.max(0,a.land-dt*5);
 a.g.position.set(f.x,f.y,f.z);a.g.rotation.y=f.yaw;a.base.position.y=.035-f.y;
 smooth(a.rig.rotation,'x',dash?.65:hit?-.18:clamp(forward*.018,-.16,.19));
 smooth(a.rig.rotation,'z',clamp(-side*.025,-.2,.2));
 smooth(a.hips.position,'y',.94+(air?-.06:Math.abs(Math.cos(a.phase))*.065*run)-a.land*.19);
 smooth(a.torso.rotation,'y',attack?Math.sin((.32-f.windup)/.32*Math.PI)*(f.combo===2?-1:1)*.7:-swing*.09*run);
 smooth(a.head.rotation,'y',-a.torso.rotation.y*.45);smooth(a.head.rotation,'x',air?-.1:Math.sin(clock*1.7)*.025);
 for(let j=0;j<2;j++){
  const wave=j?swing:-swing;
  smooth(a.legs[j].rotation,'x',dash?(j?.75:-.85):air?(j?-.55:.45):wave*.75*run);
  smooth(a.legs[j].rotation,'z',air?(j?-.1:.1):0);
  smooth(a.knees[j].rotation,'x',dash?1.2:air?(f.vy>0?1.15:.55):Math.max(0,-wave)*1.05*run+a.land*.7);
  smooth(a.feet[j].rotation,'x',air?-.25:-Math.max(0,wave)*.18*run);
  smooth(a.arms[j].rotation,'x',dash?.8:air?-.5:-wave*.5*run);
  smooth(a.arms[j].rotation,'z',(j?-.12:.12)+(air?(j?-.25:.25):0));
  smooth(a.arms[j].rotation,'y',0);smooth(a.elbows[j].rotation,'x',-.25-run*.4);
  a.ribbons[j].rotation.x=.15+run*.9+(air?.3:0)+Math.sin(clock*9+j)*(.06+run*.13);
  a.ribbons[j].rotation.z=Math.sin(clock*5+j)*.08-side*.018;
 }
 if(attack){const t=(.32-f.windup)/.32,s=Math.sin(t*Math.PI);a.arms[1].rotation.x=-.8+s*(f.combo===3?2.3:1.2);a.arms[1].rotation.y=(f.combo===2?-1:1)*(s*2.1-.7);a.arms[1].rotation.z=-s*1.2;a.elbows[1].rotation.x=-.2;a.trail.material.opacity=s*.26;}else a.trail.material.opacity=0;
 if(f.guard>0){a.arms[0].rotation.x=-1.2;a.elbows[0].rotation.x=-.7;a.arms[1].rotation.x=-.9;}
 a.shield.visible=f.guard>0||f.invuln>0;a.shield.rotation.y=clock*3;a.base.rotation.z=clock*.3;
 a.reactor.scale.setScalar(1+Math.sin(clock*3)*.08);
 if(dash&&rand()>.4)burst(f.x,f.y+.7,f.z,i?coral:cyan,2);
 if(f.hp<=0){a.g.rotation.z=T.MathUtils.lerp(a.g.rotation.z,-Math.PI/2,dt*4);a.g.position.y=.4;}else a.g.rotation.z=0;
}
const actors=[makeFighter(0),makeFighter(1)],effects=[],boltMeshes=[];const particleGeo=new T.BoxGeometry(.075,.075,.075);const shockGeo=new T.TorusGeometry(1,.025,5,48);
function burst(x,y,z,color,count=16){for(let i=0;i<count;i++){const m=mesh(particleGeo,color,x,y,z);m.castShadow=false;effects.push({m,life:.35+rand()*.35,max:.7,v:new T.Vector3((rand()-.5)*9,rand()*7,(rand()-.5)*9)});}}
function shock(x,z,color){const m=mesh(shockGeo,color,x,.15,z);m.rotation.x=Math.PI/2;effects.push({m,life:.45,max:.45,ring:true});}
window.addEventListener('pagehide',()=>{recorder.flush();saveStyle();});
let audioCtx,muted=false;function sound(freq=200,duration=.1,type='sine',vol=.04){if(muted||!audioCtx)return;const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.setValueAtTime(freq,audioCtx.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.25),audioCtx.currentTime+duration);gain.gain.setValueAtTime(vol,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);osc.connect(gain).connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+duration);}
const echoPractice=new URLSearchParams(location.search).has('echoPractice');
let savedCampaign={};try{savedCampaign=JSON.parse(localStorage.getItem('neon-rift-campaign')||'{}');}catch{}
let savedStyle={};try{savedStyle=JSON.parse(localStorage.getItem('neon-rift-style')||'{}');}catch{}
let playerModel=new PlayerModel(savedStyle),profileEvents=[],bossPolicy=null,echoAdapter=null,bossKind='';
let echoDialogue=null,dialogueEvents=[];
function saveStyle(){try{localStorage.setItem('neon-rift-style',JSON.stringify(playerModel.snapshot()));}catch{}}
function forgetStyle(){echoDialogue?.forget();hideEchoLine();playerModel=new PlayerModel();profileEvents=[];try{localStorage.removeItem('neon-rift-style');}catch{}if(echoAdapter)echoAdapter.profile=new PlayerModel();}
function showStyle(){const s=playerModel.style();modal('YOUR FIGHTING STYLE',s.samples<150?'ECHO IS STILL WATCHING.':'A REFLECTION OF YOU.',`<p>${Math.round(s.seconds)} seconds observed across levels 1–4. ${s.samples<150?'Play a little longer to reveal your habits.':'ECHO carries these habits into the final duel.'}</p><div class="manual"><b>APPROACH</b><span>${Math.round(s.aggression*100)}% advancing · ${Math.round(s.retreat*100)}% retreating (while moving)</span><b>CIRCLING</b><span>${Math.round(s.left*100)}% left · ${Math.round(s.right*100)}% right</span><b>FAVORITE</b><span>${s.favoriteAbility}</span><b>COMBINATIONS</b><span>${s.combos.length?s.combos.map(([k,n])=>k.replace('>',' → ')+' ('+n+')').join('<br>'):'Not enough repeated actions yet'}</span></div><p>Your profile stays on this device. Forgetting your style preserves level progress and exported history.</p><button id="forget-style" class="secondary">FORGET MY STYLE</button>`,'BACK');$('forget-style').onclick=()=>{forgetStyle();$('modal').classList.add('hidden');};}
let campaign=new Campaign(echoPractice?{level:5}:savedCampaign),recorder=new Recorder(),simulationStep=0;
const saveCampaign=()=>{if(echoPractice)return;try{localStorage.setItem('neon-rift-campaign',JSON.stringify(campaign.snapshot()));}catch{}};
if(campaign.level>1&&!campaign.completed)$('play').textContent='CONTINUE LEVEL '+campaign.level;
$('export-recording').onclick=()=>recorder.download();$('show-style').onclick=showStyle;if(echoPractice){$('play').textContent='SPAR WITH ECHO';$('reset-profile').classList.add('hidden');}
$('reset-profile').onclick=()=>{campaign=new Campaign();recorder.clear();forgetStyle();saveCampaign();$('play').textContent='ENTER THE RIFT';};
let world=createWorld(),bot=new BotPolicy(),state='menu',scores=[0,0],round=1,countdown=0,roundWait=0,clock=0,accumulator=0,lastTime=performance.now(),yaw=Math.PI,pitch=.32,shake=0,flash=0,eventLife=0;const keys=new Set(),buttons=new Set();let pending={};let trainedPolicy=null,deployedPolicy=null;
window.neonRift={loadCheckpoint:async(url='/artifacts/policy.json')=>{trainedPolicy=null;deployedPolicy?.close();deployedPolicy=new DeployedPolicy(url);await deployedPolicy.ready;trainedPolicy=(o,dt)=>deployedPolicy.act(o,dt);},getObservation:(id=1)=>observation(world,id),setPolicy:fn=>{if(fn!==null&&typeof fn!=='function')throw new TypeError('Policy must be a function or null');trainedPolicy=fn;if(fn===null){deployedPolicy?.close();deployedPolicy=null;}},reset:()=>startMatch(),getState:()=>({state,scores:[...scores],round,world:observation(world,0)}),getCampaign:()=>campaign.snapshot(),getPlayerStyle:()=>playerModel.style(),getEchoStatus:()=>({kind:bossKind,decision:echoAdapter?.lastDecision}),exportRecording:()=>recorder.download(),version:'1.1'};
const manual=`<div class="manual"><b>W A S D</b><span>WASD or arrow keys move in the direction you see. Hold Shift to sprint.</span><b>MOUSE</b><span>Turn your third-person camera and aim freely. No opponent lock.</span><b>LMB / F</b><span>Chain three blade strikes. The third strike hits harder.</span><b>RMB</b><span>Parry for 0.25 seconds. Face the attack to stun a blade attacker or reflect a pulse.</span><b>SPACE</b><span>Jump. Steer in the air with WASD; land before jumping again.</span><b>E</b><span>Dash in your movement direction. Standing still dashes backward to escape. Costs 28 stamina.</span><b>Q</b><span>Fire a pulse. Use cover to break enemy projectiles.</span></div><p>Win three rounds per level. Clear five levels to finish the campaign. A charged core at the arena center restores 12 health and all stamina. Attacks and defense share stamina—leave enough to escape.</p>`;
function modal(kicker,title,body,label,action){$('modal-kicker').textContent=kicker;$('modal-title').textContent=title;$('modal-body').innerHTML=body;$('modal-action').innerHTML=label+' <span>↗</span>';$('modal').classList.remove('hidden');$('modal-action').onclick=()=>{ $('modal').classList.add('hidden');action?.();};}
function lockPointer(){const result=canvas.requestPointerLock?.();result?.catch?.(()=>{});}
async function startMatch(){if(campaign.completed)campaign=new Campaign(echoPractice?{level:5}:{});campaign.attempt++;saveCampaign();scores=[0,0];round=1;bot=new LevelPolicy(campaign.level);
 bossPolicy?.close();bossPolicy=null;bossKind='';
 if(campaign.level===5){
  echoAdapter=new EchoAdapter(playerModel.snapshot());echoDialogue=new EchoDialogue(playerModel.snapshot());state='preparing';$('loading').textContent='ECHO IS TAKING SHAPE';$('loading').classList.remove('hidden');
  const candidate=new DeployedPolicy('/artifacts/echo-base.json',(a,o)=>echoAdapter.adapt(a,o));let timeout;
  try{await Promise.race([candidate.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Model loading timed out')),6000);})]);bossPolicy=candidate;bossKind='learned';}
  catch(error){candidate.close();bossPolicy=new EchoFallback(echoAdapter);bossKind='scripted fallback';console.warn('ECHO uses scripted fallback:',error.message);}
  finally{clearTimeout(timeout);$('loading').classList.add('hidden');}
 }
$('enemy-name').textContent=LEVELS[campaign.level-1].name;$('enemy-kind').textContent=trainedPolicy?'EXTERNAL POLICY':campaign.level===5?(bossKind==='learned'?(playerModel.samples>=150?'ECHO / LEARNED + YOUR STYLE':'ECHO / LEARNED BASE · NO STYLE YET'):'ECHO / SCRIPTED FALLBACK'):'SCRIPTED OPPONENT';for(const id of ['menu','arena-label','footer'])$(id).classList.add('hidden');$('hud').classList.remove('hidden');document.body.classList.add('playing');audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();newRound();lockPointer();}
function hideEchoLine(){$('echo-dialogue').classList.add('hidden');$('echo-line').textContent='';}
function newRound(){echoDialogue?.resetRound();dialogueEvents=[];hideEchoLine();deployedPolicy?.reset();bossPolicy?.reset();echoAdapter?.reset();playerModel.resetSequence();profileEvents=[];for(const a of actors){a.initialized=false;a.air=false;a.land=0;}world=createWorld();simulationStep=0;countdown=2.7;state='countdown';yaw=Math.PI;pitch=.32;keys.clear();buttons.clear();pending={};camera.position.set(0,5,16);updateHUD();}
$('play').onclick=startMatch;$('how').onclick=()=>modal('COMBAT MANUAL','MAKE EVERY MOVE COUNT.',manual,'READY');$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'SOUND OFF':'SOUND ON';};$('quality').onchange=()=>renderer.setPixelRatio(Math.min(devicePixelRatio,+$('quality').value));
function pause(){recorder.flush();saveStyle();if(!['playing','countdown'].includes(state))return;const previous=state;state='paused';keys.clear();buttons.clear();pending={};document.exitPointerLock?.();modal('SYSTEM PAUSED','TAKE A BREATH.',manual,'RESUME DUEL',()=>{state=previous;lockPointer();});}
document.addEventListener('keydown',e=>{if(['Space','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Escape')pause();if(!e.repeat){if(e.code==='Space')pending.jump=true;if(e.code==='KeyQ')pending.shot=true;if(e.code==='KeyE')pending.dash=true;if(e.code==='KeyF')pending.slash=true;}keys.add(e.code);});document.addEventListener('keyup',e=>keys.delete(e.code));
canvas.addEventListener('mousedown',e=>{if(state==='playing'||state==='countdown'){buttons.add(e.button);if(e.button===0)pending.slash=true;if(e.button===2)pending.parry=true;if(document.pointerLockElement!==canvas)lockPointer();}});document.addEventListener('mouseup',e=>buttons.delete(e.button));document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&state!=='paused'){yaw-=e.movementX*.002;pitch=clamp(pitch+e.movementY*.0018,.12,.8);}});document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&state==='playing')pause();});window.addEventListener('blur',pause);
const movementDirection=new T.Vector3();
function playerAction(){
 const p=world.fighters[0],e=world.fighters[1];
 camera.getWorldDirection(movementDirection);
 const fw=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 const side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 const move=movementFromCamera(fw,side,movementDirection.x,movementDirection.z);
 // A stationary dodge is an escape, rather than a lunge into the enemy.
 if(pending.dash&&!fw&&!side){const back=movementFromCamera(-1,0,movementDirection.x,movementDirection.z);Object.assign(move,back);}
 return {...move,yaw,
 sprint:keys.has('ShiftLeft')||keys.has('ShiftRight'),
 slash:buttons.has(0)||keys.has('KeyF')||pending.slash,parry:pending.parry,
 shot:keys.has('KeyQ')||pending.shot,dash:pending.dash,jump:pending.jump};
}
function handleEvents(){for(const e of world.events){const f=world.fighters[e.id??0];if(e.type==='hit'){burst(e.x,1.2,e.z,e.id?coral:cyan,20);shake=.2;if(e.id===0&&!replayMode)flash=.45;sound(110,.16,'sawtooth',.05);}if(e.type==='parry'){burst(e.x,1.4,e.z,white,30);shock(e.x,e.z,white);announce(e.id===0?'PERFECT PARRY':'COUNTERED');sound(1100,.25,'triangle',.07);shake=.14;}if(e.type==='slash')sound(260+e.combo*100,.12,'sawtooth',.015);if(e.type==='shot')sound(650,.18,'square',.015);if(e.type==='dash'){shock(f.x,f.z,e.id?coral:cyan);sound(180,.2,'triangle',.06);}if(e.type==='core'){announce(e.id===0?'CORE CLAIMED · +12 HEALTH':LEVELS[campaign.level-1].name+' CLAIMED THE CORE');shock(0,0,cyan);sound(900,.4,'sine',.06);}if(e.type==='spark')burst(e.x,1.2,e.z,white,5);if(e.type==='end'){if(e.winner!==null)scores[e.winner]++;state='roundEnd';roundWait=2.6;$('announcement').textContent=e.winner===null?'DRAW':e.winner===0?'ROUND WON':'ROUND LOST';document.exitPointerLock?.();sound(e.winner===0?700:140,.5,'triangle',.06);}}}
function announce(text){$('event').textContent=text;eventLife=1.5;}
function updateHUD(){const [p,e]=world.fighters;$('php').textContent=Math.ceil(p.hp);$('ehp').textContent=Math.ceil(e.hp);$('pbar').style.width=p.hp+'%';$('ebar').style.width=e.hp+'%';$('energy-number').textContent=Math.floor(p.energy);$('energy-bar').style.width=p.energy+'%';$('timer').textContent=Math.max(0,Math.ceil(world.remaining)).toString().padStart(2,'0');$('round').textContent='LEVEL '+campaign.level+' / 5 - ROUND '+String(round).padStart(2,'0');$('pscore').textContent=Array.from({length:3},(_,i)=>i<scores[0]?'●':'○').join(' ');$('escore').textContent=Array.from({length:3},(_,i)=>i<scores[1]?'●':'○').join(' ');for(const k of ['dash','shot']){$(k+'-cd').textContent=p[k]>0?p[k].toFixed(1)+'s':'READY';$('a-'+k).classList.toggle('cooldown',p[k]>0);}$('a-parry').classList.toggle('cooldown',p.parry>0);$('lock-indicator').textContent='MOUSE LOOK · SPACE JUMP · E DASH';}
function finishRound(){recorder.flush();saveStyle();if(Math.max(...scores)>=3){state='finished';$('announcement').textContent='';if(echoPractice){modal('PRACTICE / '+scores.join(' — '),scores[0]>=3?'YOU BEAT ECHO.':'ECHO WINS THIS TIME.','<p>This practice duel does not change campaign progress or add to your style profile.</p>','SPAR AGAIN',startMatch);return;}const won=scores[0]>=3,finishedLevel=campaign.level,result=campaign.finish(won);saveCampaign();const next=LEVELS[campaign.level-1];modal('LEVEL '+finishedLevel+' / 5 - '+scores.join(' / '),result==='complete'?'THE RIFT IS YOURS.':won?'LEVEL CLEARED.':'RISE AND TRY AGAIN.',`<p>${result==='complete'?'All five opponents defeated.':won?next.name+' - '+next.brief:'Retry this level. Earlier victories are saved.'}</p><p>ECHO reflects habits observed in levels 1–4. With little history, it relies on its base combat skills. Your style stays on this device.</p>`,result==='complete'?'NEW CAMPAIGN':won?'ENTER LEVEL '+campaign.level:'RETRY LEVEL '+campaign.level,startMatch);}else{round++;newRound();lockPointer();}}
function simulate(dt){if(replayMode){simulateReplay();return;}if(state==='countdown'){countdown-=dt;$('announcement').textContent=countdown>.6?String(Math.ceil(countdown-.6)):'FIGHT';if(countdown<=0){state='playing';$('announcement').textContent='';}return;}if(state==='roundEnd'){roundWait-=dt;if(roundWait<=0)finishRound();return;}if(state!=='playing')return;const o=observation(world,1);let a;try{a=trainedPolicy?trainedPolicy(o,dt):campaign.level===5&&bossPolicy?bossPolicy.act(o,dt):bot.act(o,dt);}catch(error){console.error('AI policy failed; falling back to built-in bot.',error);trainedPolicy=null;if(campaign.level===5&&echoAdapter){bossPolicy?.close();bossPolicy=new EchoFallback(echoAdapter);bossKind='scripted fallback';$('enemy-kind').textContent='ECHO / SCRIPTED FALLBACK';a=bossPolicy.act(o,dt);}else a=bot.act(o,dt);}const human=playerAction(),before=campaign.level<5&&simulationStep%6===0?observation(world,0):null;step(world,[human,a],dt);
if(campaign.level===5&&echoDialogue){dialogueEvents.push(...world.events);if(simulationStep%6===5){const line=echoDialogue.observe(observation(world,0),dialogueEvents,.1);dialogueEvents=[];if(line&&!world.ended){$('echo-line').textContent=line.text;$('echo-dialogue').classList.remove('hidden');}else hideEchoLine();}if(world.ended)hideEchoLine();}
 if(campaign.level<5){profileEvents.push(...world.events.map(e=>({...e})));if(simulationStep%6===5){playerModel.observe(observation(world,0),profileEvents);profileEvents=[];if(playerModel.samples%100===0)saveStyle();}}
if(campaign.level<5)recorder.add({level:campaign.level,match:campaign.attempt,round,step:simulationStep,dt,observation:before,actions:[human,a],events:world.events.map(e=>({...e})),outcome:world.ended?world.winner:null,opponent:LEVELS[campaign.level-1].style,model:trainedPolicy?'external':'scripted-v1'});simulationStep++;pending={};handleEvents();updateHUD();}
const lookAt=new T.Vector3(),desired=new T.Vector3(),targetScreen=new T.Vector3();
function render(dt){clock+=dt;
 if(state==='menu'){world.fighters[0].x=3;world.fighters[0].z=5;world.fighters[0].yaw=-.6;world.fighters[1].x=-1;world.fighters[1].z=-3;world.fighters[1].yaw=2.4;camera.position.set(26+Math.sin(clock*.08)*2,15,29);camera.lookAt(-3,1,0);}
 else if(replayMode&&replay){const [p,e]=world.fighters,mx=(p.x+e.x)/2,mz=(p.z+e.z)/2,d=Math.hypot(p.x-e.x,p.z-e.z);desired.set(mx+10,Math.max(10,7+d*.3),mz+Math.max(13,d*.75));camera.position.lerp(desired,1-Math.exp(-dt*4));camera.lookAt(mx,1,mz);$('target-label').style.display='none';}
 else{const p=world.fighters[0],e=world.fighters[1];const camDist=7.7;desired.set(p.x-Math.sin(yaw)*camDist,2.1+pitch*7+p.y*.65,p.z-Math.cos(yaw)*camDist);for(const [x,z]of PILLARS){const n=Math.hypot(desired.x-x,desired.z-z);if(n<2.2)desired.y=Math.max(desired.y,6.2);}camera.position.lerp(desired,1-Math.exp(-dt*8));lookAt.set(p.x+Math.sin(yaw)*3,1.4+p.y*.65,p.z+Math.cos(yaw)*3);if(shake>0){camera.position.x+=(rand()-.5)*shake;camera.position.y+=(rand()-.5)*shake;}camera.lookAt(lookAt);targetScreen.set(e.x,3.2+e.y,e.z).project(camera);$('target-label').style.left=(targetScreen.x*.5+.5)*innerWidth+'px';$('target-label').style.top=(-targetScreen.y*.5+.5)*innerHeight+'px';$('target-label').style.display=targetScreen.z<1?'block':'none';$('distance').textContent=distance(p,e).toFixed(1)+' M';}
 for(let i=0;i<2;i++)animateFighter(actors[i],world.fighters[i],dt,i);
 core.visible=world.core<=0||state==='menu';coreOrb.rotation.y=clock;coreOrb.rotation.z=clock*.5;coreOrb.position.y=1.2+Math.sin(clock*2)*.15;coreRing.rotation.z=clock;tealLight.intensity=70+Math.sin(clock)*15;
 while(boltMeshes.length<world.projectiles.length){const m=mesh(new T.SphereGeometry(.15,8,8),cyan);m.add(new T.PointLight(0x77ffdd,3,3));boltMeshes.push(m);}for(let i=0;i<boltMeshes.length;i++){const p=world.projectiles[i],m=boltMeshes[i];m.visible=!!p;if(p){m.position.set(p.x,p.y??1.25,p.z);m.material=p.owner?coral:cyan;m.scale.set(1,1,2.4);m.rotation.y=Math.atan2(p.dx,p.dz);}}
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;if(e.life<=0){scene.remove(e.m);effects.splice(i,1);continue;}if(e.ring)e.m.scale.setScalar(1+(1-e.life/e.max)*4);else{e.m.position.addScaledVector(e.v,dt);e.v.y-=dt*10;e.m.scale.setScalar(e.life/e.max);}}
 shake=Math.max(0,shake-dt);flash=Math.max(0,flash-dt);$('damage').style.opacity=flash;eventLife-=dt;if(eventLife<=0)$('event').textContent='';renderer.render(scene,camera);
}
const replayMode=new URLSearchParams(location.search).get('trainingReplay');
let replay=null,replayBudget=0;
function sendReplayStatus(){if(!replay)return;const s=replay.match.side;parent.postMessage({type:'rift-replay-state',frame:replay.frame,frames:replay.match.frames.length,time:world.time,ended:world.ended,winner:world.winner,side:s,hp:world.fighters.map(f=>f.hp),energy:world.fighters[s].energy,action:replay.action,paused:replay.paused,speed:replay.speed},location.origin);}
function simulateReplay(){if(!replay)return;replayBudget+=replay.paused?0:replay.speed;while(replayBudget>=1){replayBudget--;if(!replay.tick())break;world=replay.world;const original=world.events;world.events=original.filter(e=>e.type!=='end');handleEvents();world.events=original;updateHUD();$('round').textContent='MODEL REPLAY / '+(replay.index+1);$('announcement').textContent=world.ended?(world.winner===null?'DRAW':world.winner===replay.match.side?'MODEL WINS':'BASELINE WINS'):'';if(replay.substep===0)sendReplayStatus();} }
if(replayMode){
 const files={imitation:'relative-imitation-replays.json',base:'relative-base-replays.json',refined:'relative-replays.json'};
 const file=files[replayMode];
 if(file)fetch('/artifacts/'+file).then(r=>{if(!r.ok)throw Error('Replay unavailable');return r.json();}).then(data=>{
  replay=new TrainingReplay(data,Number(new URLSearchParams(location.search).get('fight')||0)%data.matches.length);world=replay.world;state='replay';muted=true;
  for(const id of ['menu','arena-label','footer'])$(id).classList.add('hidden');$('hud').classList.remove('hidden');document.body.classList.add('playing');
  document.querySelector('.health.player b').textContent=replay.match.side===0?'TRAINED POLICY':'BASELINE';$('enemy-name').textContent=replay.match.side===1?'TRAINED POLICY':'BASELINE';$('enemy-kind').textContent='RECORDED EVALUATION';
  document.querySelector('.bottom-hud').style.display='none';$('crosshair').style.display='none';$('lock-indicator').style.display='none';document.querySelector('header').style.display='none';
  camera.position.set(15,15,20);sendReplayStatus();
 }).catch(e=>{$('loading').classList.remove('hidden');$('loading').textContent=e.message;});
 window.addEventListener('message',({origin,source,data})=>{if(origin!==location.origin||source!==parent||!replay)return;if(data.type==='replay-pause')replay.paused=!replay.paused;if(data.type==='replay-speed'&&[.5,1,2,4].includes(data.speed))replay.speed=data.speed;if(data.type==='replay-restart'){replay.reset(replay.index);world=replay.world;replayBudget=0;for(const a of actors)a.initialized=false;}sendReplayStatus();});
}
function frame(now){const dt=Math.min((now-lastTime)/1000,.05);lastTime=now;accumulator+=dt;while(accumulator>=1/60){simulate(1/60);accumulator-=1/60;}render(dt);requestAnimationFrame(frame);}window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});$('loading').classList.add('hidden');requestAnimationFrame(frame);
