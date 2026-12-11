import {writeFileSync} from 'node:fs';
import {RelativeArena,SCHEMA,FEATURES,ACTIONS} from './relative.mjs';
const observations=[],actions=[],outcomes=[];
for(let seed=0;seed<160;seed++){
 const env=new RelativeArena();let r=env.reset({seed,side:Math.floor(seed/40)%2,opponent:1+Math.floor(seed/40)});
 while(!r.terminated){observations.push(r.observation);actions.push(r.teacherAction);r=env.advance(r.teacherAction);}
 outcomes.push(r.info);
}
writeFileSync('artifacts/relative-demonstrations.json',JSON.stringify({source:'synthetic',teacher:'LevelPolicy-5-quantized',schema:SCHEMA,features:FEATURES,actionSpace:ACTIONS,observations,actions,outcomes}));
console.log(JSON.stringify({decisions:actions.length,wins:outcomes.filter(r=>r.winner===r.side).length,matches:outcomes.length}));
