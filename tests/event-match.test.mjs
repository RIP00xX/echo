import test from 'node:test';
import assert from 'node:assert/strict';
import {eventsMatch} from '../training/event-match.mjs';
test('replay permits coordinate rounding only',()=>{
 const e={type:'hit',id:0,amount:16,x:9.397820662490881,z:1};
 assert.ok(eventsMatch([e],[{...e,x:9.397820662490883}]));
 for(const change of [{amount:16.000000001},{id:1},{type:'parry'},{x:e.x+.001},{x:NaN}])assert.equal(eventsMatch([e],[{...e,...change}]),false);
 assert.equal(eventsMatch([e],[]),false);
 assert.equal(eventsMatch([{type:'end',winner:0}],[{type:'end',winner:1}]),false);
});
