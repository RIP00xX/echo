"""Record actual model decisions for exact reconstruction in the JS simulator."""
import argparse,json
from pathlib import Path
import torch
from stable_baselines3 import PPO
from env import CombatEnv
p=argparse.ArgumentParser();p.add_argument('model');p.add_argument('--out',default='artifacts/relative-replays.json');a=p.parse_args();torch.set_num_threads(2)
m=PPO.load(a.model,device='cpu');matches=[]
for style in range(1,5):
    env=CombatEnv(style,relative=True)
    try:
        seed=3000+style;side=style%2;obs,_=env.reset(seed=seed,options={'side':side});frames=[];done=False
        while not done:
            action=m.predict(obs,deterministic=True)[0].tolist()
            obs,reward,t,tr,info=env.step(action);done=t or tr
            frames.append(dict(action=action,events=env.last_events,reward=reward))
        matches.append(dict(seed=seed,side=side,opponent=style,frames=frames,outcome=info))
    finally:env.close()
Path(a.out).write_text(json.dumps(dict(source='synthetic',schema='combat-relative-v2',model=a.model,matches=matches)))
print('Recorded',len(matches),'actual model fights',flush=True)
