import argparse,json,time,hashlib
from pathlib import Path
import torch
from stable_baselines3 import PPO
from stable_baselines3.common.env_checker import check_env
from stable_baselines3.common.monitor import Monitor
from env import CombatEnv,ROOT

def evaluate(model, matches):
    rows=[]
    for style in range(1,5):
        env=CombatEnv(style)
        try:
            for seed in range(1000,1000+matches):
                obs,_=env.reset(seed=seed);done=False;dealt=taken=0
                while not done:
                    action=model.predict(obs,deterministic=True)[0] if model else env.action_space.sample()
                    obs,_,term,trunc,info=env.step(action);done=term or trunc;dealt+=info['damageDealt'];taken+=info['damageTaken']
                rows.append(dict(**info,result='draw' if info['winner'] is None else 'win' if info['winner']==info['side'] else 'loss',totalDamageDealt=dealt,totalDamageTaken=taken))
        finally:env.close()
    return {'matches':len(rows),'wins':sum(r['result']=='win' for r in rows),'draws':sum(r['result']=='draw' for r in rows),'rows':rows}

def main():
    p=argparse.ArgumentParser();p.add_argument('command',choices=['check','train','evaluate']);p.add_argument('--steps',type=int,default=32768);p.add_argument('--seed',type=int,default=42);p.add_argument('--matches',type=int,default=8);p.add_argument('--model',default='artifacts/base');p.add_argument('--resume');a=p.parse_args();torch.set_num_threads(2);out=ROOT/'artifacts';out.mkdir(exist_ok=True)
    if a.command=='evaluate':
        report=evaluate(PPO.load(a.model,device='cpu'),a.matches);(out/'evaluation.json').write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if k!='rows'});return
    raw=CombatEnv()
    try:
        check_env(raw)
        if a.command=='check':
            for seed in range(4):
                raw.action_space.seed(seed);raw.reset(seed=seed);done=False
                while not done:_,_,t,tr,_=raw.step(raw.action_space.sample());done=t or tr
            print('Environment validation and four full random rollouts passed');return
        env=Monitor(raw,str(out/(Path(a.model).stem+'-training')))
        model=PPO.load(a.resume,env=env,device='cpu') if a.resume else PPO('MlpPolicy',env,seed=a.seed,device='cpu',n_steps=1024,batch_size=128,n_epochs=5,policy_kwargs=dict(net_arch=[128,128]),verbose=0)
        before=evaluate(model,a.matches);start=time.time();model.learn(a.steps);model.save(a.model);after=evaluate(model,a.matches)
        report=dict(schema='combat-v1',seed=a.seed,steps=model.num_timesteps,seconds=time.time()-start,device='cpu',before=before,after=after,combat_sha256=hashlib.sha256((ROOT/'combat.js').read_bytes()).hexdigest())
        Path(a.model+'.json').write_text(json.dumps(report,indent=2));print(json.dumps({k:report[k] for k in ['steps','seconds']}));print('wins before / after:',before['wins'],after['wins'],'of',after['matches'])
    finally:raw.close()
if __name__=='__main__':main()
