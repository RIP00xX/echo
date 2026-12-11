import json
import subprocess
from pathlib import Path
import gymnasium as gym
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
class CombatEnv(gym.Env):
    metadata = {'render_modes': []}
    def __init__(self, opponent=None, relative=False):
        self.relative = relative
        self.observation_space = gym.spaces.Box(-1, 1, (114 if relative else 106,), dtype=np.float32)
        self.action_space = gym.spaces.MultiDiscrete([9,7,6,2] if relative else [3,3,16,2,2,2,2,2,2])
        self.opponent = opponent
        self.process = subprocess.Popen(['node', str(ROOT/'training/bridge.mjs')]+(['--relative'] if relative else []), stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding='utf-8')
        self.frozen = None
    def request(self, message):
        self.process.stdin.write(json.dumps(message)+'\n'); self.process.stdin.flush()
        line = self.process.stdout.readline()
        if not line: raise RuntimeError('Combat bridge exited')
        data = json.loads(line)
        if 'error' in data: raise RuntimeError(data['error'])
        self.enemy_obs = np.asarray(data['opponentObservation'], dtype=np.float32)
        self.teacher_action = data.get('teacherAction')
        self.last_events = data.get('events', [])
        return data
    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        self.match_seed = int(seed if seed is not None else self.np_random.integers(0, 2**30))
        self.style = self.opponent or int(self.np_random.integers(1,5))
        d=self.request(dict(cmd='reset',seed=self.match_seed,opponent=self.style,**(options or {})))
        return np.asarray(d['observation'],dtype=np.float32), d['info']
    def step(self, action):
        q=dict(cmd='step',action=np.asarray(action,dtype=int).tolist())
        if self.frozen is not None:q['opponentAction']=self.frozen.predict(self.enemy_obs,deterministic=True)[0].tolist()
        d=self.request(q);d['info']['opponent']=self.style
        return np.asarray(d['observation'],dtype=np.float32),float(d['reward']),d['terminated'],d['truncated'],d['info']
    def close(self):
        if self.process.poll() is None:
            self.process.stdin.close()
            try:self.process.wait(timeout=3)
            except subprocess.TimeoutExpired:self.process.kill();self.process.wait()
