import test from 'node:test';
import assert from 'node:assert/strict';
import {DeployedPolicy} from '../training/deployment.js';
import {observation,createWorld} from '../combat.js';
test('worker deployment encodes v2, delays actions, and rejects stale replies',async()=>{
 const original=globalThis.Worker;
 class FakeWorker{constructor(){this.messages=[];}postMessage(m){this.messages.push(m);}terminate(){this.closed=true;}}
 globalThis.Worker=FakeWorker;
 try{
  const p=new DeployedPolicy('/model.json');p.worker.onmessage({data:{ready:true,schema:'combat-relative-v2'}});await p.ready;
  const o=observation(createWorld(),1);assert.deepEqual(p.act(o),{});const request=p.worker.messages.at(-1);assert.equal(request.observation.length,114);
  p.worker.onmessage({data:{id:request.id,action:[1,3,1,0]}});
  for(let i=0;i<5;i++)assert.deepEqual(p.act(o),{});
  assert.equal(p.act(o).slash,true);p.reset();p.worker.onmessage({data:{id:request.id,action:[1,3,1,0]}});assert.equal(p.pending,null);
  p.close();assert.equal(p.worker.closed,true);
 }finally{globalThis.Worker=original;}
});
