import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TrainingReplay} from '../training/viewer-controller.js';
for(const file of ['relative-imitation-replays.json','relative-base-replays.json','relative-replays.json'])test('60 Hz viewer reproduces '+file,()=>{
 const data=JSON.parse(readFileSync(new URL('../artifacts/'+file,import.meta.url)));
 for(let i=0;i<data.matches.length;i++){
  const r=new TrainingReplay(data,i);r.paused=true;assert.equal(r.tick(),false);assert.equal(r.world.time,0);r.paused=false;
  for(let t=0;t<5500&&!r.world.ended;t++)r.tick();
  assert.ok(r.world.ended);assert.equal(r.world.winner,r.match.outcome.winner);assert.deepEqual(r.world.fighters.map(f=>f.hp),r.match.outcome.hp);
  r.reset(i);assert.equal(r.frame,0);assert.equal(r.world.time,0);
 }
});
