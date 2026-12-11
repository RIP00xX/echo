"""Bounded challenger training. Promotion requires statistically supported wins."""
import argparse,json,math,shutil
from pathlib import Path
import torch
from stable_baselines3 import PPO
from env import CombatEnv,ROOT
from run import evaluate

def lower_bound(wins,n):
    z=1.96;p=wins/n
    return (p+z*z/(2*n)-z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)))/(1+z*z/n)

class LeagueEnv(CombatEnv):
    def __init__(self,pool):super().__init__();self.pool=pool
    def reset(self,**kwargs):
        result=super().reset(**kwargs)
        # Baselines remain 30% of matches; historical opponents prevent forgetting.
        self.frozen=None if self.np_random.random()<.3 else self.pool[int(self.np_random.integers(len(self.pool)))]
        return result

def main():
    p=argparse.ArgumentParser();p.add_argument('--champion',default='artifacts/base.zip');p.add_argument('--steps',type=int,default=32768);p.add_argument('--matches',type=int,default=64);a=p.parse_args()
    if a.matches<64:raise ValueError('Promotion requires at least 64 matches')
    torch.set_num_threads(2);archive=ROOT/'artifacts/league';archive.mkdir(exist_ok=True)
    champ=PPO.load(a.champion,device='cpu');pool=[champ]+[PPO.load(x,device='cpu') for x in sorted(archive.glob('champion-*.zip'))[-4:]]
    env=LeagueEnv(pool)
    try:
        challenger=PPO.load(a.champion,env=env,device='cpu');challenger.learn(a.steps);challenger.save(str(archive/'challenger'))
    finally:env.close()
    env=CombatEnv();env.frozen=champ;wins=0;rows=[]
    try:
        for seed in range(2000,2000+a.matches):
            obs,_=env.reset(seed=seed);done=False
            while not done:obs,_,t,tr,info=env.step(challenger.predict(obs,deterministic=True)[0]);done=t or tr
            win=info['winner']==info['side'];wins+=win;rows.append(info)
    finally:env.close()
    base=evaluate(champ,8);candidate=evaluate(challenger,8)
    retained=all(sum(r['result']=='win' for r in candidate['rows'] if r['opponent']==s)>=sum(r['result']=='win' for r in base['rows'] if r['opponent']==s) for s in range(1,5))
    promoted=lower_bound(wins,a.matches)>.5 and retained
    report=dict(matches=a.matches,wins=wins,wilson_lower=lower_bound(wins,a.matches),promoted=promoted,rows=rows,champion_baselines=base,challenger_baselines=candidate)
    (archive/'promotion.json').write_text(json.dumps(report,indent=2))
    if promoted:
        count=len(list(archive.glob('champion-*.zip')));shutil.copyfile(a.champion,archive/f'champion-{count:04}.zip');challenger.save(a.champion)
    print('Promoted:',promoted,'wins:',wins,'/',a.matches)
if __name__=='__main__':main()
