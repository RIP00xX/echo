import {readFileSync,writeFileSync} from 'node:fs';
import {createWorld,step,observation} from '../combat.js';
import {eventsMatch} from './event-match.mjs';
const data=JSON.parse(readFileSync(process.argv[2],'utf8')),groups=new Map(),records=[];
for(const r of data.records||[]){if(r.source!=='human')continue;const key=[r.session,r.match,r.level,r.round].join('/');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
let rejected=0;
for(const [match,frames]of groups){const w=createWorld(),samples=[];let i=0,events=[],valid=true;
 for(const f of frames){if(f.step!==i++){valid=false;break;}step(w,f.actions,f.dt);if(!eventsMatch(w.events,f.events)){valid=false;break;}events.push(...w.events);if(i%6===0){samples.push({source:'human',match,observation:observation(w,0),events});events=[];}}
 if(valid&&w.ended)records.push(...samples);else rejected++;
}
if(!records.length)throw Error('No complete reproducible human matches found. Export play history after a completed round.');
writeFileSync(process.argv[3]||'artifacts/player-dataset.json',JSON.stringify({source:'human',rejectedMatches:rejected,records}));console.log({samples:records.length,rejected});
