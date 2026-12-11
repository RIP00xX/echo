import {readFileSync,writeFileSync} from 'node:fs';
import {RelativeArena,decodeRelative} from './relative.mjs';
import {predict} from './actor.js';
import {observation,step} from '../combat.js';
import {LevelPolicy} from '../campaign.js';
import {PlayerModel,EchoAdapter,ABILITY,movement} from '../player-model.js';
const actor=JSON.parse(readFileSync('artifacts/echo-base.json'));
const profiles={},summary={},records=[];
// Disjoint whole fights for synthetic profile construction and testing.
for(const style of [2,3,4]){
 const profile=new PlayerModel({},'synthetic');
 for(let seed=0;seed<8;seed++){
  const arena=new RelativeArena();arena.reset({seed,side:0,opponent:1});const w=arena.world,teacher=new LevelPolicy(style),rival=new LevelPolicy(1);profile.resetSequence();let events=[];
  while(!w.ended){const actions=[teacher.act(observation(w,0),1/60),rival.act(observation(w,1),1/60)];step(w,actions,1/60);events.push(...w.events);if(Math.round(w.time*60)%6===0){const o=observation(w,0);profile.observe(o,events);records.push({match:`${style}-${seed}`,style,source:'synthetic',observation:o,events});events=[];}}
 }
 profiles[style]=profile.snapshot();summary[style]=profile.style();
}
const rows=[];
for(const style of [2,3,4])for(const seed of [2020,2021,2022,2023,2024,2025,2026,2027])for(const variant of ['base','prediction','personalized','wrong-profile']){
 const arena=new RelativeArena(),echo=new EchoAdapter(profiles[variant==='wrong-profile'?(style===2?3:2):style],{imitation:variant==='personalized'||variant==='wrong-profile',prediction:variant!=='base'});
 let r=arena.reset({seed,side:seed%2,opponent:style});const modes={};
 arena.decodeAction=(a,o)=>{const action=echo.adapt(decodeRelative(a,o),o);modes[echo.lastDecision.mode]=(modes[echo.lastDecision.mode]||0)+1;return action;};
 while(!r.terminated)r=arena.advance(predict(actor,r.observation));
 rows.push({style,seed,variant,...r.info,win:r.info.winner===r.info.side,modes});
}
const totals=Object.fromEntries(['base','prediction','personalized','wrong-profile'].map(v=>{const r=rows.filter(x=>x.variant===v);return [v,{wins:r.filter(x=>x.win).length,matches:r.length,perStyle:Object.fromEntries([2,3,4].map(s=>[s,r.filter(x=>x.style===s&&x.win).length]))}];}));
writeFileSync('artifacts/personalization-synthetic.json',JSON.stringify({source:'synthetic',warning:'Scripted profiles only. No claim of human prediction or personalization benefit.',profiles:summary,totals,rows},null,2));
writeFileSync('artifacts/player-model-synthetic-records.json',JSON.stringify({source:'synthetic',records}));
console.log(JSON.stringify(totals));
