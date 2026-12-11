export const ARENA=18;
export const PILLARS=[[-8,-5],[8,-5],[-8,5],[8,5]];
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function fighter(id,x,z){return{id,x,z,y:0,vy:0,jumpHeld:false,vx:0,vz:0,yaw:id?0:Math.PI,hp:100,energy:100,slash:0,shot:0,dash:0,parry:0,guard:0,invuln:0,stun:0,windup:0,combo:0,comboTime:0,attackHit:false,dashTime:0,dx:0,dz:0,kills:0};}
export function createWorld(){return{fighters:[fighter(0,0,10),fighter(1,0,-10)],projectiles:[],events:[],time:0,remaining:90,ended:false,winner:null,core:12};}
export function observation(w,id){const s=w.fighters[id],e=w.fighters[1-id];return{self:{...s},opponent:{...e},projectiles:w.projectiles.map(p=>({...p})),arena:{radius:ARENA,pillars:PILLARS.map(p=>[...p])},remaining:w.remaining,coreIn:w.core};}
function event(w,type,data={}){w.events.push({type,...data});}
function damage(w,def,att,amount,projectile=false){if(def.invuln>0)return 'evade';const angle=Math.atan2(att.x-def.x,att.z-def.z),facing=Math.cos(angle-def.yaw)>.15;if(def.guard>0&&facing){def.energy=clamp(def.energy+18,0,100);att.stun=projectile?att.stun:.85;event(w,'parry',{id:def.id,x:def.x,z:def.z});return 'parry';}def.hp=Math.max(0,def.hp-amount);def.stun=.17;let dx=def.x-att.x,dz=def.z-att.z,n=Math.hypot(dx,dz)||1;def.vx+=dx/n*8;def.vz+=dz/n*8;event(w,'hit',{id:def.id,amount,x:def.x,z:def.z});return 'hit';}
export function step(w,actions,dt){w.events=[];if(w.ended)return;w.time+=dt;w.remaining-=dt;w.core-=dt;
 for(const s of w.fighters){const a=actions[s.id]||{};for(const k of ['slash','shot','dash','parry','guard','invuln','stun','comboTime','dashTime'])s[k]=Math.max(0,s[k]-dt);s.energy=clamp(s.energy+dt*(s.guard>0?4:19),0,100);if(s.comboTime===0)s.combo=0;if(Number.isFinite(a.yaw))s.yaw=a.yaw;
  let mx=clamp(a.moveX||0,-1,1),mz=clamp(a.moveZ||0,-1,1),len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;}
  const jumpPressed=a.jump&&!s.jumpHeld;s.jumpHeld=!!a.jump;
  if(jumpPressed&&s.y===0&&s.stun<=0){s.vy=8;event(w,'jump',{id:s.id});}
  s.vy-=22*dt;s.y=Math.max(0,s.y+s.vy*dt);if(s.y===0)s.vy=0;
  if(s.stun<=0){if(a.dash&&s.dash===0&&s.energy>=28){s.energy-=28;s.dash=1.3;s.dashTime=.19;s.invuln=.23;let n=Math.hypot(mx,mz);s.dx=n?mx/n:Math.sin(s.yaw);s.dz=n?mz/n:Math.cos(s.yaw);event(w,'dash',{id:s.id});}
   if(a.parry&&s.parry===0&&s.energy>=20&&s.windup===0){s.energy-=20;s.parry=1.05;s.guard=.25;event(w,'guard',{id:s.id});}
   if(a.slash&&s.slash===0&&s.energy>=16&&s.guard===0){s.energy-=16;s.combo=s.combo%3+1;s.comboTime=1.1;s.slash=.46;s.windup=.32;s.attackHit=false;event(w,'slash',{id:s.id,combo:s.combo});}
   if(a.shot&&s.shot===0&&s.energy>=24&&s.guard===0){s.energy-=24;s.shot=2.2;w.projectiles.push({owner:s.id,y:s.y+1.25,x:s.x+Math.sin(s.yaw)*1.1,z:s.z+Math.cos(s.yaw)*1.1,dx:Math.sin(s.yaw),dz:Math.cos(s.yaw),life:2.5});event(w,'shot',{id:s.id});}
   const sprint=a.sprint&&len>.1&&s.energy>5;let speed=sprint?8.4:6;if(sprint)s.energy=Math.max(0,s.energy-dt*29);if(s.windup>0)speed*=.85;if(s.guard>0)speed*=.8;s.x+=mx*speed*dt;s.z+=mz*speed*dt;
  }
  if(s.dashTime>0){s.x+=s.dx*25*dt;s.z+=s.dz*25*dt;}s.x+=s.vx*dt;s.z+=s.vz*dt;s.vx*=Math.exp(-10*dt);s.vz*=Math.exp(-10*dt);
  if(s.windup>0){s.windup=Math.max(0,s.windup-dt);if(s.windup<.17&&!s.attackHit){s.attackHit=true;const e=w.fighters[1-s.id],d=distance(s,e),ang=Math.atan2(e.x-s.x,e.z-s.z);if(d<3.25&&Math.abs(s.y-e.y)<1.15&&Math.cos(ang-s.yaw)>.2)damage(w,e,s,s.combo===3?25:16);}}
  const r=Math.hypot(s.x,s.z);if(r>ARENA-.75){s.x*= (ARENA-.75)/r;s.z*= (ARENA-.75)/r;}for(const [x,z]of PILLARS){let dx=s.x-x,dz=s.z-z,n=Math.hypot(dx,dz);if(n<1.85){if(n<.001){dx=1;n=1;}s.x=x+dx/n*1.85;s.z=z+dz/n*1.85;}}
 }
 const [a,b]=w.fighters;let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<1.15&&d>.001&&Math.abs(a.y-b.y)<1.8){const push=(1.15-d)/2;a.x-=dx/d*push;a.z-=dz/d*push;b.x+=dx/d*push;b.z+=dz/d*push;}
 for(const p of w.projectiles){p.life-=dt;p.x+=p.dx*22*dt;p.z+=p.dz*22*dt;const e=w.fighters[1-p.owner],s=w.fighters[p.owner];if(distance(p,e)<.95&&(p.y??1.25)>e.y+.15&&(p.y??1.25)<e.y+2.35){const result=damage(w,e,{...s,x:p.x-p.dx,z:p.z-p.dz},18,true);if(result==='parry'){p.owner=e.id;p.dx*=-1;p.dz*=-1;p.x+=p.dx*1.3;p.z+=p.dz*1.3;}else p.life=0;}if(Math.hypot(p.x,p.z)>ARENA||PILLARS.some(([x,z])=>Math.hypot(x-p.x,z-p.z)<1.25)){p.life=0;event(w,'spark',{x:p.x,z:p.z});}}
 w.projectiles=w.projectiles.filter(p=>p.life>0);
 if(w.core<=0){for(const s of w.fighters)if(Math.hypot(s.x,s.z)<2.4){s.energy=100;s.hp=Math.min(100,s.hp+12);w.core=15;event(w,'core',{id:s.id});break;}}
 if(a.hp<=0||b.hp<=0||w.remaining<=0){w.ended=true;w.winner=a.hp===b.hp?null:a.hp>b.hp?0:1;event(w,'end',{winner:w.winner});}
}
export class BotPolicy{constructor(level=1){this.level=level;this.clock=0;this.action={};this.side=1;}act(o,dt){this.clock-=dt;if(this.clock>0)return this.action;this.clock=[.3,.17,.09][this.level];const s=o.self,e=o.opponent,dx=e.x-s.x,dz=e.z-s.z,d=Math.hypot(dx,dz)||1;let forward=d>3?1:d<2?-0.5:.08;let strafe=Math.sin(o.remaining*.9)>0?1:-1;let mx=dx/d*forward+dz/d*strafe*.62,mz=dz/d*forward-dx/d*strafe*.62;
 if(o.coreIn<=0&&s.hp<82&&d>4){mx=-s.x/Math.max(1,Math.hypot(s.x,s.z));mz=-s.z/Math.max(1,Math.hypot(s.x,s.z));}
 for(const [x,z]of o.arena.pillars){const px=s.x+mx*2-x,pz=s.z+mz*2-z,n=Math.hypot(px,pz);if(n<2.9){mx+=px/Math.max(n,.1)*1.9;mz+=pz/Math.max(n,.1)*1.9;}}
 const threat=o.projectiles.some(p=>p.owner!==s.id&&distance(p,s)<[2,4,5][this.level]);const melee=e.windup>.10&&d<3.4;return this.action={moveX:mx,moveZ:mz,yaw:Math.atan2(dx,dz),slash:d<3&&s.energy>22,shot:d>4&&d<15&&s.energy>38,parry:this.level>0&&(threat||melee),dash:s.energy>45&&((threat&&this.level===0)||(d>7&&d<12&&s.hp>e.hp)),sprint:d>12};}}
