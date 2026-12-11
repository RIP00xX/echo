"""Export SB3's exact categorical actor to browser-readable MLP weights."""
import argparse,json
from pathlib import Path
from stable_baselines3 import PPO
import torch
p=argparse.ArgumentParser();p.add_argument('model');p.add_argument('--out',default='artifacts/policy.json');a=p.parse_args()
m=PPO.load(a.model,device='cpu');layers=[]
for layer in m.policy.mlp_extractor.policy_net:
    if isinstance(layer,torch.nn.Linear):layers.append(dict(weight=layer.weight.detach().tolist(),bias=layer.bias.detach().tolist()))
    elif not isinstance(layer,torch.nn.Tanh):raise ValueError('Only Tanh actors supported')
layers.append(dict(weight=m.policy.action_net.weight.detach().tolist(),bias=m.policy.action_net.bias.detach().tolist()))
actions=m.action_space.nvec.tolist()
schema='combat-relative-v2' if actions==[9,7,6,2] else 'combat-v1'
Path(a.out).write_text(json.dumps(dict(schema=schema,actions=actions,layers=layers)))
print(a.out)
