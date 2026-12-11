import readline from 'node:readline';
import {Arena} from './adapter.mjs';
import {RelativeArena} from './relative.mjs';
const arena=process.argv.includes('--relative')?new RelativeArena():new Arena();
for await(const line of readline.createInterface({input:process.stdin})){try{const q=JSON.parse(line);const r=q.cmd==='reset'?arena.reset(q):q.cmd==='step'?arena.advance(q.action,q.opponentAction):null;if(!r)throw Error('Unknown command');process.stdout.write(JSON.stringify(r)+'\n');}catch(e){process.stdout.write(JSON.stringify({error:e.message})+'\n');}}
