import {readFileSync} from 'node:fs';
import {createWorld,step} from '../combat.js';
const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
const groups=new Map();for(const r of data.records){const key=[r.session,r.match,r.level,r.round].join('/');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
let complete=0,incomplete=0;for(const [key,rows]of groups){const w=createWorld();let expected=0,valid=true;for(const r of rows){if(r.step!==expected++){valid=false;break;}step(w,r.actions,r.dt);if(JSON.stringify(w.events)!==JSON.stringify(r.events))throw Error(`Replay mismatch ${key} step ${r.step}`);}if(valid&&w.ended)complete++;else incomplete++;}
console.log(JSON.stringify({complete,incomplete,dropped:data.dropped??0}));
