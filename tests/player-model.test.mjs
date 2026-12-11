import test from 'node:test';
import assert from 'node:assert/strict';
import {PlayerModel,EchoAdapter,context,PROFILE_VERSION} from '../player-model.js';
import {createWorld,observation} from '../combat.js';
import {EchoFallback} from '../echo-policy.js';
function profile(direction){return new PlayerModel({version:PROFILE_VERSION,source:'synthetic',samples:700,moves:direction==='left'?[0,0,0,0,700]:[0,0,0,700,0],ranges:[0,700,0]},'synthetic');}
test('profile learns executed abilities only and uses the previous context',()=>{
 const m=new PlayerModel(),w=createWorld();m.observe(observation(w,0),[]);w.fighters[0].z-=.5;
 m.observe(observation(w,0),[{type:'slash',id:1}]);assert.equal(m.abilities[1],0);
 m.observe(observation(w,0),[{type:'slash',id:0}]);assert.equal(m.abilities[1],1);
 assert.equal(m.contexts['none:far:normal'].abilities[1],1);
});
test('empty or sparse profile leaves base policy unchanged',()=>{
 const a=new EchoAdapter(new PlayerModel().snapshot()),o=observation(createWorld(),1),base={moveX:.5,moveZ:.2,yaw:0,shot:true};assert.deepEqual(a.adapt(base,o),base);
});
test('a successful parry outcome does not count as a second guard activation',()=>{
 const m=new PlayerModel(),o=observation(createWorld(),0);m.observe(o,[{type:'guard',id:0},{type:'parry',id:0}]);assert.equal(m.abilities[2],1);assert.equal(m.combos['parry>parry'],undefined);
});
test('opposite circling habits produce opposite style changes',()=>{
 const o=observation(createWorld(),1),base={moveX:0,moveZ:0,yaw:0};
 const left=new EchoAdapter(profile('left').snapshot()).adapt(base,o),right=new EchoAdapter(profile('right').snapshot()).adapt(base,o);
 assert.ok(left.moveX*right.moveX<0);
 assert.ok(Math.abs(left.moveX)<=.25&&Math.abs(right.moveX)<=.25);
});
test('boss freezes its profile and ignores later training changes',()=>{
 const p=profile('right'),boss=new EchoAdapter(p.snapshot());p.moves[3]=0;p.moves[4]=700;assert.equal(boss.profile.moves[3],700);
});
test('profiles round trip and synthetic profiles cannot load as human data',()=>{
 const p=profile('left');assert.deepEqual(new PlayerModel(p.snapshot(),'synthetic').snapshot(),p.snapshot());assert.equal(new PlayerModel(p.snapshot()).samples,0);
});
test('recognized combo can change the next legal ability',()=>{
 const p=profile('right');p.combos['slash>jump']=10;const boss=new EchoAdapter(p.snapshot()),o=observation(createWorld(),1);o.self.windup=.3;
 const a=boss.adapt({moveX:0,moveZ:0,yaw:0},o);assert.equal(a.jump,true);assert.equal(boss.lastDecision.mode,'combo');
});
test('high-support prediction can counter repeated close attacks',()=>{
 const p=profile('right'),o=observation(createWorld(),1);o.opponent.z=-8;o.self.z=-10;
 const key=context({...o,self:o.opponent,opponent:o.self});p.contexts[key]={moves:[0,100,0,0,0],abilities:[0,100,0,0,0,0]};
 const a=new EchoAdapter(p.snapshot()).adapt({slash:true,yaw:0},o);assert.equal(a.parry,true);assert.equal(a.slash,false);
});
test('fallback also delays initial decision and does not change combat',()=>{
 const boss=new EchoFallback(new EchoAdapter(new PlayerModel().snapshot())),o=observation(createWorld(),1);
 for(let i=0;i<6;i++)assert.deepEqual(boss.act(o),{});assert.ok(Number.isFinite(boss.act(o).yaw));
});
