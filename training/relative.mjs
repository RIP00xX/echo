import {Arena} from './adapter.mjs';
import {clamp,createWorld,observation,PILLARS} from '../combat.js';
import {LevelPolicy} from '../campaign.js';
export const SCHEMA='combat-relative-v2';
export const ACTIONS=[9,7,6,2];
const MOVES=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const ANGLES=[-Math.PI,-Math.PI/2,-Math.PI/6,0,Math.PI/6,Math.PI/2,Math.PI];
const ABILITIES=['none','slash','parry','dash','jump','shot'];
function basis(o){const dx=o.opponent.x-o.self.x,dz=o.opponent.z-o.self.z,d=Math.hypot(dx,dz);return {x:d>1e-6?dx/d:0,z:d>1e-6?dz/d:1,d};}
export function decodeRelative(a,o){
 if(!Array.isArray(a)||a.length!==4||a.some((v,i)=>!Number.isInteger(v)||v<0||v>=ACTIONS[i]))throw Error('Invalid relative action');
 const b=basis(o),[f,r]=MOVES[a[0]],n=Math.hypot(f,r)||1;
 return {moveX:(b.x*f-b.z*r)/n,moveZ:(b.z*f+b.x*r)/n,yaw:Math.atan2(b.x,b.z)+ANGLES[a[1]],...Object.fromEntries(ABILITIES.slice(1).map(k=>[k,k===ABILITIES[a[2]]])),sprint:!!a[3]};
}
export function quantizeRelative(a,o){
 const b=basis(o),f=(a.moveX||0)*b.x+(a.moveZ||0)*b.z,r=-(a.moveX||0)*b.z+(a.moveZ||0)*b.x;
 let move=0,best=Infinity;MOVES.forEach(([x,z],i)=>{const n=Math.hypot(x,z)||1,d=(f-x/n)**2+(r-z/n)**2;if(d<best){best=d;move=i;}});
 const delta=Math.atan2(Math.sin((a.yaw||0)-Math.atan2(b.x,b.z)),Math.cos((a.yaw||0)-Math.atan2(b.x,b.z)));
 let aim=0;best=Infinity;ANGLES.forEach((v,i)=>{const d=Math.abs(Math.atan2(Math.sin(delta-v),Math.cos(delta-v)));if(d<best){best=d;aim=i;}});
 // Preserve the teacher's defensive intention when it asks for several abilities.
 const ability=a.parry?2:a.dash?3:a.jump?4:a.slash?1:a.shot?5:0;
 return [move,aim,ability,a.sprint?1:0];
}
export function relativeFeatures(o,queued={}){
 const s=o.self,e=o.opponent,b=basis(o),v=[],names=[];
 const add=(name,value)=>{names.push(name);v.push(clamp(value,-1,1));};
 const vec=(name,x,z,scale)=>{add(name+'.forward',(x*b.x+z*b.z)/scale);add(name+'.right',(-x*b.z+z*b.x)/scale);};
 for(const [k,scale]of Object.entries({y:3,vy:10,hp:100,energy:100,slash:1,shot:2.2,dash:1.3,parry:1.05,guard:.25,invuln:.23,stun:1,windup:.32,combo:3}))add('self.'+k,s[k]/scale);
 vec('self.facing',Math.sin(s.yaw),Math.cos(s.yaw),1);vec('self.knockback',s.vx,s.vz,16);add('self.jumpHeld',s.jumpHeld?1:0);
 // Opponent features are visible state; no opponent energy or internal cooldowns.
 for(const [k,scale]of Object.entries({y:3,vy:10,hp:100,guard:.25,invuln:.23,windup:.32}))add('opponent.'+k,e[k]/scale);
 vec('opponent.facing',Math.sin(e.yaw),Math.cos(e.yaw),1);
 add('distance',b.d/36);vec('arena.center',-s.x,-s.z,18);add('arena.edge',(18-Math.hypot(s.x,s.z))/18);add('time',o.remaining/90);add('core',o.coreIn/15);
 PILLARS.map(([x,z])=>({x:x-s.x,z:z-s.z})).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z)).forEach((p,i)=>vec('pillar'+i,p.x,p.z,36));
 const shots=o.projectiles.slice().sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z)).slice(0,8);
 for(let i=0;i<8;i++){const p=shots[i];add('projectile'+i+'.present',p?1:0);add('projectile'+i+'.owner',p?(p.owner===s.id?1:-1):0);vec('projectile'+i+'.position',p?p.x-s.x:0,p?p.z-s.z:0,36);add('projectile'+i+'.height',p?(p.y-s.y)/4:0);vec('projectile'+i+'.direction',p?p.dx:0,p?p.dz:0,1);add('projectile'+i+'.life',p?p.life/2.5:0);}
 vec('queued.move',queued.moveX||0,queued.moveZ||0,1);vec('queued.facing',Math.sin(queued.yaw??s.yaw),Math.cos(queued.yaw??s.yaw),1);
 for(const k of [...ABILITIES.slice(1),'sprint'])add('queued.'+k,queued[k]?1:0);
 return {values:v,names};
}
export const FEATURES=relativeFeatures(observation(createWorld(),0)).names;
export class RelativeArena extends Arena{
 reset(options){this.teacher=new LevelPolicy(5);return super.reset(options);}
 result(){const r=super.result();r.teacherAction=quantizeRelative(this.teacher.act(observation(this.world,this.side),.1),observation(this.world,this.side));return r;}
 encodeObservation(o){return relativeFeatures(o,this.previous?.[o.self.id]||{}).values;}
 decodeAction(a,o){return decodeRelative(a,o);}
}
