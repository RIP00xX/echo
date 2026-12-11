"""Optional imitation warm start using ONLY clearly labeled scripted data."""
import json
import numpy as np
import torch
from stable_baselines3 import PPO
from env import CombatEnv,ROOT
torch.set_num_threads(2);torch.manual_seed(42)
d=json.loads((ROOT/'artifacts/demonstrations.json').read_text());assert d['source']=='synthetic'
x=torch.tensor(d['observations'],dtype=torch.float32);y=torch.tensor(d['actions'],dtype=torch.long)
env=CombatEnv()
try:
    m=PPO('MlpPolicy',env,seed=42,device='cpu',n_steps=1024,batch_size=128,n_epochs=5,policy_kwargs=dict(net_arch=[128,128]))
    optimizer=torch.optim.Adam(m.policy.parameters(),lr=.001)
    for epoch in range(40):
        losses=[]
        for ids in torch.randperm(len(x)).split(512):
            distribution=m.policy.get_distribution(x[ids]);loss=-distribution.log_prob(y[ids]).mean();optimizer.zero_grad();loss.backward();optimizer.step();losses.append(loss.item())
        if epoch%10==0:print('epoch',epoch,'loss',np.mean(losses),flush=True)
    m.save(str(ROOT/'artifacts/bootstrap'))
    (ROOT/'artifacts/bootstrap.json').write_text(json.dumps(dict(schema='combat-v1',source='synthetic',decisions=len(x),epochs=40,seed=42)))
finally:env.close()
