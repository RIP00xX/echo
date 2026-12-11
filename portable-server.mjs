import http from 'node:http';
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url)),dir=path.join(root,'player-data');
await mkdir(dir,{recursive:true});
let player;try{player=JSON.parse(await readFile(path.join(dir,'player-id.json'),'utf8')).id;}catch{player=randomUUID();await writeFile(path.join(dir,'player-id.json'),JSON.stringify({id:player}));}
const token=randomUUID(),port=Number(process.env.PORT||5187),origin=`http://127.0.0.1:${port}`;let pending=Promise.resolve();
const allowed=new Set(['index.html','style.css','game.js','combat.js','controls.js','campaign.js','recording.js','player-model.js','echo-policy.js','echo-dialogue.js','vendor/three.module.js','training/viewer-controller.js','training/deployment.js','training/adapter.mjs','training/relative.mjs','training/policy-worker.js','training/actor.js','artifacts/echo-base.json']);
const server=http.createServer(async(req,res)=>{
 const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
 if(req.headers.host!==`127.0.0.1:${port}`)return json(403,{error:'Invalid host'});
 const name=new URL(req.url,origin).pathname;
 if(name==='/api/local-config'&&req.method==='GET')return json(200,{portable:true,player,token});
 if(name==='/api/recordings'&&req.method==='POST'){
  if(req.headers.origin!==origin||req.headers['x-rift-token']!==token)return json(403,{error:'Invalid origin or token'});
  let body='',bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>8*1024*1024)return json(413,{error:'Chunk too large'});body+=chunk;}
  const data=JSON.parse(body);if(!/^[a-zA-Z0-9-]{1,80}$/.test(data.session)||!Array.isArray(data.records)||!data.records.length||data.records.length>10000||data.records.some(r=>r.source!=='human'||r.session!==data.session))return json(400,{error:'Invalid recording'});
  const filename=`player-${player}-session-${data.session}.json`,file=path.join(dir,filename);
  const job=pending.then(async()=>{let saved={schema:'neon-rift-trajectory-v1',source:'human',player,session:data.session,dropped:0,records:[]};try{saved=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
   const key=r=>[r.session,r.match,r.level,r.round,r.step].join('/'),seen=new Set(saved.records.map(key));for(const r of data.records)if(!seen.has(key(r))){saved.records.push(r);seen.add(key(r));}
   saved.updatedAt=new Date().toISOString();await writeFile(file+'.tmp',JSON.stringify(saved));await rename(file+'.tmp',file);return saved.records.length;
  });pending=job.catch(()=>{});return json(200,{file:filename,frames:await job});
 }
 if(req.method!=='GET')return json(405,{error:'Method not allowed'});
 const relative=name==='/'?'index.html':name.slice(1);if(!allowed.has(relative))return json(404,{error:'Not found'});
 const data=await readFile(path.join(root,relative));res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'})[path.extname(relative)],'Cache-Control':'no-store'});res.end(data);
 }catch(e){console.error(e.message);json(500,{error:'Could not save or load file. Check folder permissions and free disk space.'});}
});
server.on('error',e=>{console.error('Could not start: '+e.message+'\nClose another NEON RIFT launcher if it is already running.');process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(`NEON RIFT: ${origin}\nKeep this window open. Recordings save in player-data.\nClose this window after clicking SAVE PLAYER DATA in the game.`));
