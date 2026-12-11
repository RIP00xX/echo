"""CPU-bounded combat-v2 experiment. Synthetic imitation, then real PPO updates."""
import argparse,json,time,hashlib,math
from pathlib import Path
import numpy as np
import torch
from stable_baselines3 import PPO
from stable_baselines3.common.monitor import Monitor
from stable_baselines3.common.env_checker import check_env
from env import CombatEnv,ROOT

def evaluate(model,matches=8,start=1000):
    rows=[]
    for style in range(1,5):
        env=CombatEnv(style,relative=True)
        try:
            for i in range(matches):
                obs,_=env.reset(seed=start+i,options={'side':i%2})
                done=False;dealt=taken=0;decisions=0
                while not done:
                    action=model.predict(obs,deterministic=True)[0]
                    obs,_,term,trunc,info=env.step(action);done=term or trunc
                    dealt+=info['damageDealt'];taken+=info['damageTaken'];decisions+=1
                rows.append(dict(**info,result='draw' if info['winner'] is None else 'win' if info['winner']==info['side'] else 'loss',totalDamageDealt=dealt,totalDamageTaken=taken,decisions=decisions))
        finally:env.close()
    wins=sum(r['result']=='win' for r in rows);n=len(rows);p=wins/n;z=1.96
    center=(p+z*z/(2*n))/(1+z*z/n);half=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/(1+z*z/n)
    return dict(matches=n,wins=wins,draws=sum(r['result']=='draw' for r in rows),wilson95=[center-half,center+half],per_style={str(s):sum(r['result']=='win' for r in rows if r['opponent']==s) for s in range(1,5)},rows=rows)

def summary(r):return {k:v for k,v in r.items() if k!='rows'}

def main():
    p=argparse.ArgumentParser();p.add_argument('command',choices=['check','train','evaluate']);p.add_argument('--steps',type=int,default=16384);p.add_argument('--epochs',type=int,default=30);p.add_argument('--matches',type=int,default=8);p.add_argument('--seed',type=int,default=73);p.add_argument('--model',default='artifacts/relative-base');p.add_argument('--resume');p.add_argument('--start-seed',type=int,default=1000);a=p.parse_args()
    torch.set_num_threads(2);torch.manual_seed(a.seed);np.random.seed(a.seed)
    target=Path(a.model);target.parent.mkdir(parents=True,exist_ok=True)
    if a.command=='evaluate':
        r=evaluate(PPO.load(a.model,device='cpu'),a.matches,a.start_seed);Path(str(target)+'.eval.json').write_text(json.dumps(r,indent=2));print(json.dumps(summary(r)),flush=True);return
    raw=CombatEnv(relative=True)
    try:
        check_env(raw)
        if a.command=='check':
            for seed in range(4):
                raw.action_space.seed(seed);raw.reset(seed=seed);done=False
                while not done:_,_,t,tr,_=raw.step(raw.action_space.sample());done=t or tr
            print('v2 environment validation and four complete random rollouts passed',flush=True);return
        env=Monitor(raw,str(target)+'-training')
        m=PPO.load(a.resume,env=env,device='cpu') if a.resume else PPO('MlpPolicy',env,seed=a.seed,device='cpu',learning_rate=3e-5,n_steps=1024,batch_size=128,n_epochs=3,ent_coef=.001,target_kl=.015,policy_kwargs=dict(net_arch=[128,128]),verbose=0)
        report=dict(schema='combat-relative-v2',seed=a.seed,device='cpu',combat_sha256=hashlib.sha256((ROOT/'combat.js').read_bytes()).hexdigest(),adapter_sha256=hashlib.sha256((ROOT/'training/relative.mjs').read_bytes()).hexdigest(),parameters=dict(learning_rate=3e-5,n_steps=1024,batch_size=128,n_epochs=3,ent_coef=.001,target_kl=.015))
        start=time.time()
        if not a.resume:
            d=json.loads((ROOT/'artifacts/relative-demonstrations.json').read_text());assert d['source']=='synthetic' and d['schema']==report['schema']
            x=torch.tensor(d['observations'],dtype=torch.float32);y=torch.tensor(d['actions'],dtype=torch.long)
            opt=torch.optim.Adam(list(m.policy.mlp_extractor.policy_net.parameters())+list(m.policy.action_net.parameters()),lr=.001)
            for epoch in range(a.epochs):
                losses=[]
                for ids in torch.randperm(len(x)).split(512):
                    loss=-m.policy.get_distribution(x[ids]).log_prob(y[ids]).mean();opt.zero_grad();loss.backward();opt.step();losses.append(loss.item())
                if epoch%10==0:print('imitation epoch',epoch,'loss',float(np.mean(losses)),flush=True)
            m.save(str(target)+'-imitation');report['synthetic_decisions']=len(x);report['imitation_epochs']=a.epochs
        before=evaluate(m,a.matches);report['before']=before;print('BEFORE',json.dumps(summary(before)),flush=True)
        for chunk in range(0,a.steps,4096):
            m.learn(min(4096,a.steps-chunk),reset_num_timesteps=False);m.save(str(target)+'-latest');print('PPO decisions',m.num_timesteps,flush=True)
        m.save(str(target));report['after']=evaluate(m,a.matches);report['steps']=m.num_timesteps;report['seconds']=time.time()-start
        Path(str(target)+'.json').write_text(json.dumps(report,indent=2));print('AFTER',json.dumps(summary(report['after'])),flush=True)
    finally:raw.close()
if __name__=='__main__':main()
