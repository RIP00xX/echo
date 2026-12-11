import {eventsMatch} from './training/event-match.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {createWorld,step} from './combat.js';
const d=JSON.parse(readFileSync('artifacts/player-human-merged.json')),groups=new Map(),report={levels:{},failures:[],valid:[],abilities:{},frames:d.records.length};
for(const r of d.records){const k=[r.session,r.match,r.level,r.round].join('/');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);for(const e of r.events)if(e.id===0&&['slash','guard','dash','jump','shot'].includes(e.type))report.abilities[e.type]=(report.abilities[e.type]||0)+1;}
for(const [k,rows] of groups){const lv=report.levels[rows[0].level]??={rounds:0,wins:0,losses:0,draws:0,incomplete:0,seconds:0};lv.rounds++;lv.seconds+=rows.reduce((n,r)=>n+r.dt,0);const end=rows.at(-1).events.find(e=>e.type==='end');if(!end)lv.incomplete++;else if(end.winner===0)lv.wins++;else if(end.winner===1)lv.losses++;else lv.draws++;
const w=createWorld();let bad=null;for(let i=0;i<rows.length;i++){const r=rows[i];if(r.step!==i){bad={reason:'step gap',i,step:r.step};break;}step(w,r.actions,r.dt);if(!eventsMatch(w.events,r.events)){bad={reason:'event mismatch',i,expected:r.events,actual:w.events};break;}}
if(bad)report.failures.push({round:k,...bad});else if(w.ended)report.valid.push(k);else report.failures.push({round:k,reason:'incomplete'});
}
report.rounds=groups.size;writeFileSync('artifacts/player-data-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,failures:report.failures.slice(0,4)},null,2));
