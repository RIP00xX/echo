import test from 'node:test';
import assert from 'node:assert/strict';
import {EchoDialogue} from '../echo-dialogue.js';
import {PlayerModel} from '../player-model.js';
function arena(){return {self:{id:0,x:0,z:0},opponent:{id:1,x:0,z:10}};}
function tick(d,o,types=[]){return d.observe(o,types.map(type=>({id:0,type})),.1);}
test('idle, isolated guard and enemy events do not invent a pattern',()=>{const d=new EchoDialogue(),o=arena();for(let i=0;i<200;i++)d.observe(o,[{id:1,type:'shot'}],.1);tick(d,o,['guard']);assert.equal(d.active,null);});
test('repeated shield before attack triggers and respects cooldown',()=>{const d=new EchoDialogue(),o=arena();let spoken;for(let i=0;i<100;i++){const line=tick(d,o,i%20===0?['guard']:i%20===5?['slash']:[]);if(line)spoken=line;}assert.equal(spoken.kind,'shield');assert.equal(d.used.get('shield').count,1);for(let i=0;i<150;i++)tick(d,o,i%20===0?['guard']:i%20===5?['slash']:[]);assert.equal(d.used.get('shield').count,1);});
test('retreating with repeated shots triggers kiting line',()=>{const d=new EchoDialogue(),o=arena();for(let i=0;i<80;i++){o.self.z-=.1;tick(d,o,i%15===0?['shot']:[]);}assert.equal(d.active.kind,'kite');});
test('history needs live confirmation and forget removes it',()=>{const p=new PlayerModel();p.combos['parry>slash']=5;const d=new EchoDialogue(p.snapshot()),o=arena();for(let i=0;i<80;i++)tick(d,o);assert.equal(d.active,null);tick(d,o,['guard']);tick(d,o,['slash']);assert.equal(d.active.kind,'shield');d.forget();assert.equal(d.active,null);assert.deepEqual(d.history.combos,{});});
test('round reset clears sequences and retains dialogue cooldown',()=>{const d=new EchoDialogue(),o=arena();tick(d,o,['guard']);d.resetRound();tick(d,o,['slash']);assert.equal(d.recent[0].shield,0);assert.equal(d.next,7);});
test('a shield long before attacking is not shield-then-strike',()=>{const d=new EchoDialogue(),o=arena();for(let j=0;j<4;j++){tick(d,o,['guard']);for(let i=0;i<20;i++)tick(d,o);tick(d,o,['slash']);}assert.equal(d.active,null);});
