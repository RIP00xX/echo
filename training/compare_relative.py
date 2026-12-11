"""Separate deterministic evaluation, including both arena sides per seed."""
import argparse,json,math
from pathlib import Path
import torch
from stable_baselines3 import PPO
from env import CombatEnv

def evaluate(path,seeds):
    model=PPO.load(path,device='cpu');rows=[]
    for style in range(1,5):
        env=CombatEnv(style,relative=True)
        try:
            for seed in seeds:
                for side in (0,1):
                    obs,_=env.reset(seed=seed,options={'side':side});done=False;dealt=taken=0
                    while not done:
                        obs,_,t,tr,info=env.step(model.predict(obs,deterministic=True)[0]);done=t or tr
                        dealt+=info['damageDealt'];taken+=info['damageTaken']
                    rows.append(dict(**info,result='draw' if info['winner'] is None else 'win' if info['winner']==side else 'loss',totalDamageDealt=dealt,totalDamageTaken=taken))
        finally:env.close()
    n=len(rows);wins=sum(r['result']=='win' for r in rows);p=wins/n;z=1.96
    c=(p+z*z/(2*n))/(1+z*z/n);h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/(1+z*z/n)
    return dict(model=path,matches=n,wins=wins,draws=sum(r['result']=='draw' for r in rows),wilson95=[c-h,c+h],per_style={str(s):sum(r['result']=='win' for r in rows if r['opponent']==s) for s in range(1,5)},rows=rows)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('models',nargs='+');p.add_argument('--seeds',type=int,default=10);p.add_argument('--start-seed',type=int,default=2020);p.add_argument('--out',default='artifacts/relative-comparison.json');a=p.parse_args();torch.set_num_threads(2)
    report=dict(schema='combat-relative-v2',seed_range=[a.start_seed,a.start_seed+a.seeds-1],both_sides=True,limitation='The legacy spawn generator repeats every 40 seeds; these are evaluation matches, not evidence of unseen-layout generalization.',models=[])
    for path in a.models:
        r=evaluate(path,range(a.start_seed,a.start_seed+a.seeds));report['models'].append(r);Path(a.out).write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in r.items() if k!='rows'}),flush=True)
