import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {RelativeArena,SCHEMA} from './relative.mjs';
const data=JSON.parse(readFileSync(process.argv[2],'utf8'));assert.equal(data.schema,SCHEMA);let decisions=0;
for(const m of data.matches){const env=new RelativeArena();let r=env.reset(m);for(const frame of m.frames){r=env.advance(frame.action);assert.deepEqual(r.events,frame.events);assert.ok(Math.abs(r.reward-frame.reward)<1e-10);decisions++;}assert.ok(r.terminated);assert.equal(r.info.winner,m.outcome.winner);assert.deepEqual(r.info.hp,m.outcome.hp);}
console.log(JSON.stringify({matches:data.matches.length,decisions,eventsAndOutcomesMatch:true}));
