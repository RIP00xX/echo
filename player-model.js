import {clamp,distance} from './combat.js';
export const PROFILE_VERSION='rift-player-v1';
export const MOVEMENT=['idle','advance','retreat','right','left'];
export const ABILITY=['none','slash','parry','dash','jump','shot'];
const zeros=n=>Array(n).fill(0),sum=a=>a.reduce((x,y)=>x+y,0);
const clean=(a,n)=>Array.from({length:n},(_,i)=>Number.isFinite(a?.[i])?clamp(a[i],0,1e7):0);
const distribution=a=>{const n=sum(a);return a.map(x=>(x+1)/(n+a.length));};
const mode=a=>a.indexOf(Math.max(...a));
export function context(o,last='none'){return `${last}:${distance(o.self,o.opponent)<3.5?'close':distance(o.self,o.opponent)<9?'mid':'far'}:${o.self.hp<35?'low':'normal'}`;}
export function movement(o,previous){
 if(!previous)return 0;const dx=o.self.x-previous.x,dz=o.self.z-previous.z;if(Math.hypot(dx,dz)<.04)return 0;
 const x=o.opponent.x-o.self.x,z=o.opponent.z-o.self.z,n=Math.hypot(x,z)||1,f=(dx*x+dz*z)/n,r=(-dx*z+dz*x)/n;
 return Math.abs(f)>Math.abs(r)?f>0?1:2:r>0?3:4;
}
export class PlayerModel{
 constructor(saved={},source='human'){
  if(saved?.version!==PROFILE_VERSION||saved.source!==source)saved={};this.source=source;
  this.samples=clamp(Number.isFinite(saved.samples)?saved.samples:0,0,1e7);this.moves=clean(saved.moves,5);this.abilities=clean(saved.abilities,6);this.ranges=clean(saved.ranges,3);this.lowMoves=clean(saved.lowMoves,5);this.dodgeMoves=clean(saved.dodgeMoves,5);
  this.contexts={};for(const [k,v]of Object.entries(saved.contexts||{}))if(/^(none|slash|parry|dash|jump|shot):(close|mid|far):(low|normal)$/.test(k))this.contexts[k]={moves:clean(v?.moves,5),abilities:clean(v?.abilities,6)};
  this.combos={};for(const [k,v]of Object.entries(saved.combos||{}))if(/^(slash|parry|dash|jump|shot)>(slash|parry|dash|jump|shot)$/.test(k)&&Number.isFinite(v))this.combos[k]=clamp(v,0,1e7);
  this.resetSequence();
 }
 resetSequence(){this.previous=null;this.last='none';this.lastAt=-10;this.elapsed=0;}
 observe(o,events,dt=.1){
  this.elapsed+=dt;const move=movement(o,this.previous),executed=events.filter(e=>e.id===o.self.id&&['slash','guard','dash','jump','shot'].includes(e.type)).map(e=>e.type==='guard'?'parry':e.type).filter(k=>ABILITY.includes(k)&&k!=='none');
  const ability=executed.at(-1)||'none';this.samples++;this.moves[move]++;this.abilities[ABILITY.indexOf(ability)]++;
  this.ranges[distance(o.self,o.opponent)<3.5?0:distance(o.self,o.opponent)<9?1:2]++;if(o.self.hp<35)this.lowMoves[move]++;if(executed.includes('dash'))this.dodgeMoves[move]++;
  // A 100 ms-ahead label belongs to the PREVIOUS observable context.
  if(this.previous){const c=this.contexts[this.previous.context]??={moves:zeros(5),abilities:zeros(6)};c.moves[move]++;c.abilities[ABILITY.indexOf(ability)]++;}
  for(const next of executed){if(this.last!=='none'&&this.elapsed-this.lastAt<=1.5){const k=this.last+'>'+next;this.combos[k]=(this.combos[k]||0)+1;}this.last=next;this.lastAt=this.elapsed;}
  if(this.elapsed-this.lastAt>1.5)this.last='none';this.previous={x:o.self.x,z:o.self.z,context:context(o,this.last)};
 }
 predict(o,last='none'){
  const c=this.contexts[context(o,last)],n=c?sum(c.moves):0,moves=distribution(c?.moves||this.moves),abilities=distribution(c?.abilities||this.abilities);
  return {moves,abilities,support:n,confidence:clamp(n/100,0,1)*clamp((Math.max(...moves)-.2)/.8,0,1)};
 }
 style(){const n=sum(this.moves.slice(1))||1,active=sum(this.abilities.slice(1))||1;
  return {samples:this.samples,seconds:this.samples/10,confidence:clamp(this.samples/600,0,1),aggression:this.moves[1]/n,retreat:this.moves[2]/n,right:this.moves[3]/n,left:this.moves[4]/n,preferredRange:[2.5,6,12][mode(this.ranges)],favoriteAbility:sum(this.abilities.slice(1))?ABILITY[1+mode(this.abilities.slice(1))]:'none',favoriteAbilityShare:Math.max(...this.abilities.slice(1))/active,dodge:sum(this.dodgeMoves)?MOVEMENT[mode(this.dodgeMoves)]:'unknown',lowHealth:sum(this.lowMoves)?MOVEMENT[mode(this.lowMoves)]:'unknown',combos:Object.entries(this.combos).sort((a,b)=>b[1]-a[1]).slice(0,3)};
 }
 snapshot(){return JSON.parse(JSON.stringify({version:PROFILE_VERSION,source:this.source,samples:this.samples,moves:this.moves,abilities:this.abilities,ranges:this.ranges,lowMoves:this.lowMoves,dodgeMoves:this.dodgeMoves,contexts:this.contexts,combos:this.combos}));}
}
// Bounded statistical personalization; not a newly trained boss neural network.
export class EchoAdapter{
 constructor(profile,{imitation=true,prediction=true}={}){this.profile=new PlayerModel(profile,profile.source);this.options={imitation,prediction};this.reset();}
 reset(){this.lastPlayer='none';this.lastPlayerAt=-10;this.lastSelf='none';this.lastSelfAt=-10;this.lastCopy=-10;this.time=0;this.previousEnemy=null;this.previousSelf=null;this.lastDecision={mode:'base',confidence:0};}
 adapt(base,o){
  this.time+=.1;const a={...base},s=o.self,e=o.opponent,d=distance(s,e),x=(e.x-s.x)/(d||1),z=(e.z-s.z)/(d||1),style=this.profile.style();
  const visible=(f,p)=>f.windup>(p?.windup??0)?'slash':f.guard>(p?.guard??0)?'parry':f.dashTime>(p?.dashTime??0)?'dash':f.y>.1&&(p?.y??0)<=.1?'jump':null;
  const seen=visible(e,this.previousEnemy)||(o.projectiles.some(p=>p.owner===e.id&&p.life>2.38)?'shot':null);if(seen){this.lastPlayer=seen;this.lastPlayerAt=this.time;}if(this.time-this.lastPlayerAt>1.5)this.lastPlayer='none';
  const own=visible(s,this.previousSelf)||(o.projectiles.some(p=>p.owner===s.id&&p.life>2.38)?'shot':null);if(own){this.lastSelf=own;this.lastSelfAt=this.time;}
  const p=this.profile.predict({...o,self:e,opponent:s},this.lastPlayer);
  const danger=o.projectiles.some(b=>b.owner!==s.id&&Math.hypot(b.x-s.x,b.z-s.z)<4)||e.windup>0&&d<3.5;let decision='base';
  if(this.options.imitation&&style.confidence>.25&&!danger&&s.energy>35){
   const blend=.25*style.confidence,forward=clamp((d-style.preferredRange)*.2,-.7,1),strafe=style.right-style.left;
   a.moveX=(base.moveX||0)*(1-blend)+(x*forward-z*strafe)*blend;a.moveZ=(base.moveZ||0)*(1-blend)+(z*forward+x*strafe)*blend;decision='style';
   const candidates=style.combos.filter(([key,n])=>key.startsWith(this.lastSelf+'>')&&n>=4);
   if(candidates.length&&this.time-this.lastSelfAt<1.5&&this.time-this.lastCopy>1.5){const next=candidates[0][0].split('>')[1];
    const legal=next==='slash'?d<3.2&&s.slash===0:next==='shot'?d>4&&s.shot===0:next==='dash'?s.dash===0:next==='jump'?s.y===0:next==='parry'?d<4&&s.parry===0:false;
    if(legal&&!base.parry){for(const k of ABILITY.slice(1))a[k]=k===next;this.lastCopy=this.time;decision='combo';}
   }
  }
  if(this.options.prediction&&p.confidence>.55&&p.support>=30&&a.shot){
   const move=mode(p.moves),v=move===1?[-x,-z]:move===2?[x,z]:move===3?[z,-x]:move===4?[-z,x]:[0,0];
   const lead=Math.min(.3,d/22)*6*p.confidence;a.yaw=Math.atan2(e.x+v[0]*lead-s.x,e.z+v[1]*lead-s.z);decision='prediction';
  }
  if(this.options.prediction&&p.support>=40&&p.abilities[1]>.55&&d<3.2&&s.parry===0&&s.energy>35){for(const k of ABILITY.slice(1))a[k]=k==='parry';decision='counter';}
  this.previousEnemy={...e};this.previousSelf={...s};this.lastDecision={mode:decision,confidence:p.confidence,support:p.support};return a;
 }
}
