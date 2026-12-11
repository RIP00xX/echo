import {PlayerModel,movement} from './player-model.js';

const lines={
 shield:["You think that shield will win every fight? I've seen what comes next.","Shield, then strike. You're giving away your rhythm."],
 kite:["You think running away will let you win? The more you run, the closer I get.","Another retreat. Another shot. I know this dance."],
 shots:["Every answer is another pulse. You're becoming predictable.","Keep firing. I'm learning the spaces between your shots."],
 rush:["Always forward. Always swinging. Let's see you change the rhythm.","You rush in like hesitation is defeat. I've noticed."],
 dash:["Strike, then dash away. How many times before I catch the exit?", "I remember that escape. Show me something new."]
};
// Dialogue uses recorded activations and visible displacement, never pending input.
export class EchoDialogue{
 constructor(profile={}){this.history=new PlayerModel(profile);this.time=0;this.next=7;this.used=new Map();this.lastKind=null;this.resetRound();}
 resetRound(){this.recent=[];this.previous=null;this.guardAt=-10;this.slashAt=-10;this.active=null;}
 forget(){this.history=new PlayerModel();this.resetRound();this.used.clear();this.next=this.time+7;}
 observe(o,events,dt){
  this.time+=dt;
  if(this.active&&this.time>=this.active.until)this.active=null;
  const move=movement(o,this.previous);this.previous={x:o.self.x,z:o.self.z};
  const sample={time:this.time,move,shot:0,slash:0,shield:0,escape:0};
  for(const e of events){if(e.id!==o.self.id)continue;
   if(e.type==='guard')this.guardAt=this.time;
   if(e.type==='slash'){sample.slash++;if(this.time-this.guardAt<=1.5){sample.shield++;this.guardAt=-10;}this.slashAt=this.time;}
   if(e.type==='shot')sample.shot++;
   if(e.type==='dash'&&this.time-this.slashAt<=1.5){sample.escape++;this.slashAt=-10;}
  }
  this.recent.push(sample);this.recent=this.recent.filter(s=>this.time-s.time<=18);
  if(this.time<this.next)return this.active;
  const total=k=>this.recent.reduce((n,s)=>n+(s[k]||0),0),moving=this.recent.filter(s=>s.move!==0),retreat=moving.filter(s=>s.move===2).length/Math.max(1,moving.length),advance=moving.filter(s=>s.move===1).length/Math.max(1,moving.length);
  const history=this.history,combo=k=>history.combos[k]||0;
  const candidates=[];
  if(total('shield')>=3||(total('shield')>=1&&combo('parry>slash')>=4))candidates.push('shield');
  if(total('shot')>=4&&total('slash')<=1&&moving.length>=20&&retreat>.5)candidates.push('kite');
  if(total('escape')>=3||(total('escape')>=1&&combo('slash>dash')>=4))candidates.push('dash');
  if(total('shot')>=6&&total('slash')===0)candidates.push('shots');
  if(total('slash')>=5&&moving.length>=20&&advance>.6)candidates.push('rush');
  const kind=candidates.find(k=>this.time-(this.used.get(k)?.at??-100)>=40&&k!==this.lastKind)??candidates.find(k=>this.time-(this.used.get(k)?.at??-100)>=40);
  if(kind){const count=this.used.get(kind)?.count||0;this.active={kind,text:lines[kind][count%lines[kind].length],until:this.time+6};this.used.set(kind,{at:this.time,count:count+1});this.lastKind=kind;this.next=this.time+16;}
  return this.active;
 }
}
