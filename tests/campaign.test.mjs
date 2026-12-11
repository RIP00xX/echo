import test from 'node:test';
import assert from 'node:assert/strict';
import {Campaign,LevelPolicy} from '../campaign.js';
import {createWorld,observation,step} from '../combat.js';
test('loss retries current level; five victories complete campaign',()=>{const c=new Campaign();assert.equal(c.finish(false),'retry');assert.equal(c.level,1);for(let i=1;i<5;i++){assert.equal(c.finish(true),'advance');assert.equal(c.level,i+1);}assert.equal(c.finish(true),'complete');assert.ok(c.completed);});
test('saved progression restores and invalid levels are bounded',()=>{assert.equal(new Campaign({level:99}).level,5);assert.equal(new Campaign({level:3}).level,3);assert.equal(new Campaign({level:'bad'}).level,1);});
test('all campaign opponents complete actual combat',()=>{for(let level=1;level<=5;level++){const w=createWorld(),bots=[new LevelPolicy(3),new LevelPolicy(level)];while(!w.ended)step(w,bots.map((b,id)=>b.act(observation(w,id),1/60)),1/60);assert.ok(w.time<=90.1);}});
