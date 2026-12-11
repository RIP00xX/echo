import {writeFileSync} from 'node:fs';
import {Arena,encode} from './adapter.mjs';
import {observation} from '../combat.js';
import {LevelPolicy} from '../campaign.js';
const observations=[],actions=[];
for(let seed=0;seed<128;seed++){const env=new Arena();env.reset({seed,opponent:1+seed%4});const teacher=new LevelPolicy(5);while(!env.world.ended){const o=observation(env.world,env.side),a=teacher.act(o,.1);const quant=x=>Math.abs(x??0)<.3?1:x>0?2:0;const action=[quant(a.moveX),quant(a.moveZ),((Math.round(a.yaw*8/Math.PI)%16)+16)%16,...['slash','parry','dash','jump','shot','sprint'].map(k=>a[k]?1:0)];observations.push(encode(o));actions.push(action);env.advance(action);}}
writeFileSync('artifacts/demonstrations.json',JSON.stringify({source:'synthetic',teacher:'LevelPolicy-5',seeds:[0,127],observations,actions}));console.log(observations.length,'synthetic decisions');
