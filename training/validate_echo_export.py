import json,subprocess,time
import numpy as np
import torch
from stable_baselines3 import PPO
from env import ROOT
torch.set_num_threads(2)
m=PPO.load(str(ROOT/'artifacts/relative-refined.zip'),device='cpu')
d=json.loads((ROOT/'artifacts/relative-demonstrations.json').read_text())
x=d['observations'][::max(1,len(d['observations'])//256)][:256]
expected=m.predict(np.asarray(x,dtype=np.float32),deterministic=True)[0].tolist()
script="""import {readFileSync} from 'node:fs';import {predict} from './training/actor.js';const x=JSON.parse(readFileSync(0,'utf8')),m=JSON.parse(readFileSync('artifacts/echo-base.json'));const t=performance.now();const actions=x.map(o=>predict(m,o));console.log(JSON.stringify({actions,ms:performance.now()-t}));"""
r=subprocess.run(['node','--input-type=module','-e',script],input=json.dumps(x),text=True,capture_output=True,cwd=ROOT,check=True)
actual=json.loads(r.stdout);assert actual['actions']==expected
report=dict(schema='combat-relative-v2',samples=len(x),exact_actions=True,total_ms=actual['ms'],mean_ms=actual['ms']/len(x))
(ROOT/'artifacts/echo-export-validation.json').write_text(json.dumps(report,indent=2));print(report)
