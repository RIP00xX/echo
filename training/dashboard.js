const $=id=>document.getElementById(id),frame=$('arena');
const names=['Before PPO','16,384 decisions','49,152 decisions'];
const styles=['Initiate · accessible','Sentinel · defensive','Ravager · aggressive','Spectre · mixed'];
const moves=['Hold position','Advance','Retreat','Strafe right','Strafe left','Advance right','Advance left','Retreat right','Retreat left'];
const abilities=['No ability','Blade strike','Parry','Phase dash','Jump','Pulse shot'];
const controls=[$('pause'),$('restart'),$('speed')];controls.forEach(el=>el.disabled=true);
const send=data=>frame.contentWindow.postMessage(data,location.origin);
function loadFight(){controls.forEach(el=>el.disabled=true);$('time').textContent='0.0 s';$('movement').textContent='�';$('ability').textContent='�';frame.src='/?trainingReplay='+$('checkpoint').value+'&fight='+$('fight').value;$('pause').textContent='Pause';$('outcome').textContent='LOADING REPLAY';$('progress').style.width='0%';$('speed').value='1';}
$('checkpoint').onchange=loadFight;$('fight').onchange=loadFight;
$('pause').onclick=()=>send({type:'replay-pause'});$('restart').onclick=()=>send({type:'replay-restart'});$('speed').onchange=()=>send({type:'replay-speed',speed:Number($('speed').value)});
window.addEventListener('message',({origin,source,data:d})=>{if(origin!==location.origin||source!==frame.contentWindow||d.type!=='rift-replay-state')return;
 controls.forEach(el=>el.disabled=false);$('speed').value=String(d.speed);$('pause').textContent=d.paused?'Resume':'Pause';$('progress').style.width=(100*d.frame/d.frames)+'%';$('time').textContent=d.time.toFixed(1)+' s';$('outcome').textContent=d.ended?(d.winner===null?'DRAW':d.winner===d.side?'LEARNED POLICY WINS':'BASELINE WINS'):d.paused?'PAUSED':'FIGHT IN PROGRESS';
 $('model-color').style.color=d.side===0?'#80ffe4':'#ff6c83';$('baseline-color').style.color=d.side===0?'#ff6c83':'#80ffe4';
 $('movement').textContent=d.action?moves[d.action[0]]:'Waiting';$('ability').textContent=d.action?abilities[d.action[2]]:'—';$('stamina').textContent='STAMINA '+Math.round(d.energy);
});
async function fetchText(path){const r=await fetch(path);if(!r.ok)throw Error('Could not load '+path);return r.text();}
try{
 const report=JSON.parse(await fetchText('/artifacts/relative-comparison.json')),models=report.models;
 const latest=models[2];$('winrate').textContent=Math.round(latest.wins/latest.matches*100)+'%';$('wins').textContent=latest.wins+' wins / '+latest.matches+' evaluation matches';$('initial').textContent=(models[0].wins/models[0].matches*100).toFixed(1)+'%';
 $('bars').innerHTML=models.map((m,i)=>`<div class="bar-row"><div class="bar-label"><span>${names[i]}</span><b>${m.wins}/${m.matches} · ${(m.wins/m.matches*100).toFixed(1)}%</b></div><div class="bar-track"><div class="bar-fill" style="width:${m.wins/m.matches*100}%"></div></div></div>`).join('');
 $('table').innerHTML='<table><thead><tr><th>OPPONENT</th><th>BEFORE PPO</th><th>16K DECISIONS</th><th>49K DECISIONS</th></tr></thead><tbody>'+styles.map((s,i)=>'<tr><td>'+s+'</td>'+models.map(m=>'<td>'+m.per_style[String(i+1)]+' / 20 wins</td>').join('')+'</tr>').join('')+'</tbody></table>';
 const files=await Promise.all(['/artifacts/relative-base-training.monitor.csv','/artifacts/relative-refined-training.monitor.csv'].map(fetchText));
 let episodes=[];files.forEach((csv,index)=>{let steps=index?16384:0;for(const row of csv.trim().split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).slice(1)){const [reward,length]=row.split(',').map(Number);steps+=length;if(Number.isFinite(reward)&&Number.isFinite(length))episodes.push({steps,reward});}});
 const points=episodes.map((e,i)=>({x:e.steps,y:episodes.slice(Math.max(0,i-19),i+1).reduce((s,e)=>s+e.reward,0)/Math.min(i+1,20)}));
 const lo=-1.3,hi=1.3,x=v=>40+v/49152*540,y=v=>190-(v-lo)/(hi-lo)*170;
 const path=points.map((p,i)=>(i?'L':'M')+x(p.x).toFixed(2)+','+y(p.y).toFixed(2)).join(' ');
 $('curve').innerHTML=[-1,0,1].map(v=>`<line x1="40" y1="${y(v)}" x2="580" y2="${y(v)}" stroke="#28434b" stroke-dasharray="3 5"/><text x="4" y="${y(v)+4}">${v>0?'+':''}${v}</text>`).join('')+`<path d="${path}" fill="none" stroke="#80ffe4" stroke-width="2.5"/><line x1="${x(16384)}" y1="20" x2="${x(16384)}" y2="190" stroke="#53717a" stroke-dasharray="4 5"/><text x="${x(16384)+7}" y="25">Run 2</text>`;
}catch(e){$('error').textContent=e.message;}
