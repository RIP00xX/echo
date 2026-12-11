import test from 'node:test';
import assert from 'node:assert/strict';
import {RelativeArena,FEATURES,decodeRelative,relativeFeatures} from '../training/relative.mjs';
import {observation} from '../combat.js';
test('relative schema is bounded, seeded and records queued action',()=>{
 const a=new RelativeArena(),b=new RelativeArena();assert.deepEqual(a.reset({seed:7}),b.reset({seed:7}));
 assert.equal(FEATURES.length,114);assert.equal(new Set(FEATURES).size,114);
 const action=[1,3,0,0],x=a.world.fighters[a.side].x;
 const r=a.advance(action);assert.deepEqual(r,b.advance(action));assert.equal(a.world.fighters[a.side].x,x);
 assert.ok(r.observation.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
 assert.ok(r.observation[FEATURES.indexOf('queued.move.forward')]>.99);
});
test('relative actions approach the opponent and only select one ability',()=>{
 const a=new RelativeArena();a.reset({seed:3});const o=observation(a.world,a.side),m=decodeRelative([1,3,1,0],o);
 assert.ok(m.moveX*(o.opponent.x-o.self.x)+m.moveZ*(o.opponent.z-o.self.z)>0);
 assert.equal(['slash','parry','dash','jump','shot'].filter(k=>m[k]).length,1);
 assert.throws(()=>decodeRelative([9,3,0,0],o));
});
test('opponent private cooldowns and stamina do not leak into v2',()=>{
 const a=new RelativeArena();a.reset({seed:0});const o=observation(a.world,0),before=relativeFeatures(o);
 Object.assign(o.opponent,{energy:0,slash:100,shot:100,dash:100,parry:100});assert.deepEqual(relativeFeatures(o),before);
});
