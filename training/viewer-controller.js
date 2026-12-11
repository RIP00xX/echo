import {RelativeArena,decodeRelative} from './relative.mjs';
import {observation,step} from '../combat.js';
// Reconstruct recorded policy decisions against the original deterministic opponent.
// This is playback, never a new human recording or a claim of live training.
export class TrainingReplay{
 constructor(data,index=0){this.matches=data.matches;this.speed=1;this.paused=false;this.reset(index);}
 reset(index=0){this.index=index;this.match=this.matches[index];this.env=new RelativeArena();this.env.reset(this.match);this.world=this.env.world;this.frame=0;this.substep=0;this.paused=false;this.next=null;this.action=null;}
 tick(){if(this.paused||this.world.ended)return false;
  if(this.substep===0){const f=this.match.frames[this.frame];if(!f)throw Error('Replay ended before match outcome');this.action=f.action;const s=this.match.side;this.next=[];this.next[s]=decodeRelative(f.action,observation(this.world,s));this.next[1-s]=this.env.bot.act(observation(this.world,1-s),.1);}
  step(this.world,this.env.previous,1/60);this.substep++;
  if(this.substep===6||this.world.ended){this.env.previous=this.next;this.substep=0;this.frame++;}
  return true;
 }
}
