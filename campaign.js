import {BotPolicy} from './combat.js';
export const LEVELS = [
 {name:'INITIATE',style:'accessible',brief:'Learn the arena. Win three rounds to advance.'},
 {name:'SENTINEL',style:'defensive',brief:'Break a patient defense. Bait the guard before striking.'},
 {name:'RAVAGER',style:'aggressive',brief:'Survive relentless pressure. Manage your stamina.'},
 {name:'SPECTRE',style:'mixed',brief:'Read changing tactics. Avoid repeating your escapes.'},
 {name:'ECHO',style:'boss',brief:'The final duel. Change your rhythm and deny easy counters.'}
];
export class Campaign {
 constructor(saved={}) {saved=saved&&typeof saved==='object'?saved:{};this.level=Number.isInteger(saved.level)?Math.max(1,Math.min(5,saved.level)):1;this.completed=this.level===5&&saved.completed===true;this.attempt=0;}
 finish(won){if(!won)return 'retry';if(this.level===5){this.completed=true;return 'complete';}this.level++;return 'advance';}
 snapshot(){return {level:this.level,completed:this.completed};}
}
// Hand-authored opponents until a validated trained policy is installed.
export class LevelPolicy {
 constructor(level){this.level=level;this.bot=new BotPolicy(level===1?0:level===5?2:1);this.clock=0;this.action={};}
 act(o,dt){this.clock-=dt;if(this.clock>0)return this.action;this.clock=this.level===1?.3:.15;
  const a={...this.bot.act(o,.31)},s=o.self,e=o.opponent,dx=e.x-s.x,dz=e.z-s.z,d=Math.hypot(dx,dz)||1;
  const style=this.level===4?(Math.floor(o.remaining/8)%2===0?2:3):this.level;
  if(style===2){const f=d<5?-1:d>9?.5:0;a.moveX=dx/d*f+dz/d*.5;a.moveZ=dz/d*f-dx/d*.5;a.dash=d<2.5&&s.energy>50;a.sprint=false;}
  if(style===3){a.moveX=dx/d;a.moveZ=dz/d;a.sprint=d>5&&s.energy>55;a.slash=d<3.2;a.shot=d>3.5&&s.energy>40;}
  return this.action=a;
 }
}
