import json,subprocess
import numpy as np
from stable_baselines3 import PPO
from env import ROOT
model=PPO.load(str(ROOT/'artifacts/warm-base.zip'),device='cpu')
data=json.loads((ROOT/'artifacts/demonstrations.json').read_text())
observations=data['observations'][::max(1,len(data['observations'])//128)][:128]
expected=model.predict(np.asarray(observations,dtype=np.float32),deterministic=True)[0].tolist()
script="""import {readFileSync} from 'node:fs';import {predict} from './training/actor.js';const input=JSON.parse(readFileSync(0,'utf8')),model=JSON.parse(readFileSync('artifacts/policy.json','utf8'));const start=performance.now();const actual=input.map(x=>predict(model,x));console.log(JSON.stringify({actual,ms:performance.now()-start}));"""
r=subprocess.run(['node','--input-type=module','-e',script],input=json.dumps(observations),text=True,capture_output=True,cwd=ROOT,check=True)
d=json.loads(r.stdout);assert d['actual']==expected,'Exported actor differs from PyTorch'
report=dict(samples=len(observations),exact_actions=True,total_ms=d['ms'],mean_ms=d['ms']/len(observations))
(ROOT/'artifacts/export-validation.json').write_text(json.dumps(report,indent=2));print(report)
