import {createWorld,observation,step} from '../combat.js';
import {LevelPolicy} from '../campaign.js';
import {writeFileSync,mkdirSync} from 'node:fs';
class Baseline {
 constructor(style,seed){this.style=style;this.seed=seed+1;this.bot=new LevelPolicy(style==='aggressive'?3:style==='defensive'?2:4);this.clock=0;this.action={};}
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 act(o,dt){this.clock-=dt;if(this.clock>0)return this.action;this.clock=.1;const a={...this.bot.act(o,.1)};if(this.style==='random'){a.moveX=this.random()*2-1;a.moveZ=this.random()*2-1;a.yaw=this.random()*Math.PI*2;for(const k of ['slash','parry','dash','jump','shot','sprint'])a[k]=this.random()<.25;}if(this.style==='evasive'){const dx=o.self.x-o.opponent.x,dz=o.self.z-o.opponent.z,d=Math.hypot(dx,dz)||1;a.moveX=dx/d;a.moveZ=dz/d;a.dash=d<4;a.slash=false;a.shot=d>4;}return this.action=a;}
}
const styles=['random','aggressive','defensive','evasive','mixed'],rows=[],records=[];
for(let seed=0;seed<8;seed++)for(const style of styles){const w=createWorld(),bots=[new Baseline(style,seed),new LevelPolicy(4)];if(seed%2){w.fighters.forEach(f=>{f.x=-f.x;f.z=-f.z;f.yaw+=Math.PI;});}let tick=0,dealt=0,taken=0;while(!w.ended){const obs=observation(w,0),actions=bots.map((b,id)=>b.act(observation(w,id),1/60));step(w,actions,1/60);for(const e of w.events)if(e.type==='hit'){if(e.id===0)taken+=e.amount;else dealt+=e.amount;}if(seed===0&&style==='aggressive')records.push({source:'synthetic',session:'baseline-evaluation',match:0,level:0,round:1,step:tick,dt:1/60,observation:tick%6===0?obs:null,actions,events:w.events,outcome:w.ended?w.winner:null});tick++;}rows.push({seed,style,winner:w.winner,duration:w.time,damageDealt:dealt,damageTaken:taken});}
mkdirSync('artifacts',{recursive:true});writeFileSync('artifacts/baselines.json',JSON.stringify({source:'synthetic',matches:rows.length,rows},null,2));writeFileSync('artifacts/sample-replay.json',JSON.stringify({source:'synthetic',records}));console.log('Completed',rows.length,'baseline matches');
