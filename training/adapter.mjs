import {createWorld,observation,step,clamp} from '../combat.js';
import {LevelPolicy} from '../campaign.js';
export const SCHEMA='combat-v1';
export const ACTIONS=[3,3,16,2,2,2,2,2,2];
export function decode(a){if(!Array.isArray(a)||a.length!==9||a.some((v,i)=>!Number.isInteger(v)||v<0||v>=ACTIONS[i]))throw Error('Invalid action');return {moveX:a[0]-1,moveZ:a[1]-1,yaw:a[2]*Math.PI/8,slash:!!a[3],parry:!!a[4],dash:!!a[5],jump:!!a[6],shot:!!a[7],sprint:!!a[8]};}
export function encode(o){const v=[];for(const f of [o.self,o.opponent])v.push(f.x/18,f.z/18,f.y/3,f.vy/10,Math.sin(f.yaw),Math.cos(f.yaw),f.hp/100,f.energy/100,f.slash,f.shot/2.2,f.dash/1.3,f.parry/1.05,f.guard/.25,f.invuln/.23,f.stun,f.windup/.32,f.combo/3,f.vx/16,f.vz/16);v.push((o.opponent.x-o.self.x)/36,(o.opponent.z-o.self.z)/36,o.remaining/90,o.coreIn/15);for(const p of o.projectiles.slice().sort((a,b)=>Math.hypot(a.x-o.self.x,a.z-o.self.z)-Math.hypot(b.x-o.self.x,b.z-o.self.z)).slice(0,8))v.push(1,p.owner===o.self.id?1:-1,(p.x-o.self.x)/36,(p.z-o.self.z)/36,p.y/4,p.dx,p.dz,p.life/2.5);while(v.length<106)v.push(0);return v.map(x=>clamp(x,-1,1));}
export class Arena {
 encodeObservation(o){return encode(o);}
 decodeAction(a,o){return decode(a);}
 reset({seed=0,side=seed%2,opponent=1}={}){this.seed=seed;this.side=side;this.world=createWorld();this.bot=new LevelPolicy(opponent);this.ticks=0;this.previous=[{},{}];const angle=(seed%8)*Math.PI/4,r=6+(seed%5);this.world.fighters.forEach((f,i)=>{f.x=Math.sin(angle)*r*(i?-1:1);f.z=Math.cos(angle)*r*(i?-1:1);f.yaw=Math.atan2(-f.x,-f.z);});return this.result();}
 result(){return {observation:this.encodeObservation(observation(this.world,this.side)),opponentObservation:this.encodeObservation(observation(this.world,1-this.side)),terminated:this.world.ended,truncated:false,info:{seed:this.seed,side:this.side,steps:this.ticks,winner:this.world.winner,duration:this.world.time,hp:this.world.fighters.map(f=>f.hp)}};}
 advance(action,opponentAction){if(this.world.ended)throw Error('Reset ended episode');const selected=this.decodeAction(action,observation(this.world,this.side)),enemy=opponentAction?this.decodeAction(opponentAction,observation(this.world,1-this.side)):this.bot.act(observation(this.world,1-this.side),.1);const next=[];next[this.side]=selected;next[1-this.side]=enemy;let dealt=0,taken=0;const events=[];
  // One decision interval of reaction delay, identical for both agents.
  for(let i=0;i<6&&!this.world.ended;i++){step(this.world,this.previous,1/60);this.ticks++;for(const e of this.world.events){events.push({...e,step:this.ticks});if(e.type==='hit'){if(e.id===this.side)taken+=e.amount;else dealt+=e.amount;}}}
  this.previous=next;const r=this.result();r.reward=(dealt-taken)*.002+(r.terminated?(r.info.winner===null?0:r.info.winner===this.side?1:-1):0);r.info.damageDealt=dealt;r.info.damageTaken=taken;r.events=events;return r;
 }
}
