import test from 'node:test';
import assert from 'node:assert/strict';
import {Arena,encode,decode} from '../training/adapter.mjs';
import {createWorld,observation} from '../combat.js';
test('fixed observation and bounded action schema',()=>{assert.equal(encode(observation(createWorld(),0)).length,106);assert.throws(()=>decode([99]));});
test('seeded matches reproduce and delay actions',()=>{const a=new Arena(),b=new Arena();assert.deepEqual(a.reset({seed:13}),b.reset({seed:13}));const x=a.world.fighters[a.side].x,action=[2,1,0,0,0,0,0,0,0];assert.deepEqual(a.advance(action),b.advance(action));assert.equal(a.world.fighters[a.side].x,x);assert.deepEqual(a.advance(action),b.advance(action));assert.notEqual(a.world.fighters[a.side].x,x);});
test('90 second game clock resolves as terminal, not training truncation',()=>{const a=new Arena();a.reset();a.world.remaining=.01;const r=a.advance([1,1,0,0,0,0,0,0,0]);assert.ok(r.terminated);assert.equal(r.truncated,false);});
