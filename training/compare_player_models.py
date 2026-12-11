"""Whole-match held-out comparison. No online/boss use of unvalidated neural predictors."""
import argparse,json,collections,math
from pathlib import Path
import numpy as np
import torch
from torch import nn
p=argparse.ArgumentParser();p.add_argument('dataset');p.add_argument('--allow-synthetic',action='store_true');p.add_argument('--epochs',type=int,default=12);p.add_argument('--out',default='artifacts/player-predictors.json');a=p.parse_args()
d=json.loads(Path(a.dataset).read_text());source=d.get('source')
if source!='human' and not a.allow_synthetic:raise ValueError('Synthetic data requires --allow-synthetic and cannot establish human prediction quality')
torch.set_num_threads(2);torch.manual_seed(41);rng=np.random.default_rng(41)
abilities=['none','slash','parry','dash','jump','shot']
def event_label(row):
    events=[('parry' if e['type']=='guard' else e['type']) for e in row['events'] if e.get('id')==row['observation']['self']['id'] and e['type'] in ['slash','guard','dash','jump','shot']]
    return next((abilities.index(k) for k in reversed(events) if k in abilities and k!='none'),0)
def features(o):
    s,e=o['self'],o['opponent'];dx=e['x']-s['x'];dz=e['z']-s['z'];dist=math.hypot(dx,dz)
    return [s['x']/18,s['z']/18,s['y']/3,s['vy']/10,s['hp']/100,math.sin(s['yaw']),math.cos(s['yaw']),s['guard']/.25,s['windup']/.32,e['x']/18,e['z']/18,e['y']/3,e['hp']/100,e['guard']/.25,e['windup']/.32,dist/36]
def move_label(before,after):
    s,e=after['self'],after['opponent'];dx=s['x']-before['self']['x'];dz=s['z']-before['self']['z']
    if math.hypot(dx,dz)<.04:return 0
    x=e['x']-s['x'];z=e['z']-s['z'];forward=dx*x+dz*z;right=-dx*z+dz*x
    return (1 if forward>0 else 2) if abs(forward)>abs(right) else (3 if right>0 else 4)
groups=collections.defaultdict(list)
for row in d['records']:groups[row['match']].append(row)
if len(groups)<6:raise ValueError('At least six complete matches required; more sessions are preferable')
ids=list(groups);rng.shuffle(ids);cut=max(1,int(len(ids)*.7));train_ids=set(ids[:cut]);X=[];Y=[];K=[];train=[]
for key,rows in groups.items():
    history=[];last='none';since=99
    for i,row in enumerate(rows[:-1]):
        label=event_label(row);since+=1
        if label:last=abilities[label];since=0
        if since>15:last='none'
        o=row['observation'];f=features(o);history.append(f);seq=([history[0]]*8+history)[-8:]
        distance=f[-1]*36;ctx=f"{last}:{'close' if distance<3.5 else 'mid' if distance<9 else 'far'}:{'low' if o['self']['hp']<35 else 'normal'}"
        X.append(seq);Y.append([move_label(o,rows[i+1]['observation']),event_label(rows[i+1])]);K.append(ctx);train.append(key in train_ids)
X=torch.tensor(np.array(X),dtype=torch.float32);Y=np.array(Y);mask=np.array(train);yt=torch.tensor(Y,dtype=torch.long)
class MLP(nn.Module):
    def __init__(self):super().__init__();self.net=nn.Sequential(nn.Flatten(),nn.Linear(128,64),nn.Tanh(),nn.Linear(64,11))
    def forward(self,x):return self.net(x)
class GRU(nn.Module):
    def __init__(self):super().__init__();self.gru=nn.GRU(16,32,batch_first=True);self.head=nn.Linear(32,11)
    def forward(self,x):return self.head(self.gru(x)[0][:,-1])
def metrics(pred):
    truth=Y[~mask];out={}
    for j,name in enumerate(['movement','ability']):
        support={str(k):int((truth[:,j]==k).sum()) for k in range(5 if j==0 else 6)}
        recall={k:float((pred[truth[:,j]==int(k),j]==int(k)).mean()) for k,n in support.items() if n}
        active=truth[:,j]!=0
        out[name]=dict(accuracy=float((pred[:,j]==truth[:,j]).mean()),non_idle_accuracy=float((pred[active,j]==truth[active,j]).mean()) if active.any() else None,macro_recall=float(np.mean(list(recall.values()))),per_class_recall=recall,support=support)
    return out
global_modes=[np.bincount(Y[mask,j],minlength=6).argmax() for j in range(2)]
tables={}
for k,y,t in zip(K,Y,mask):
    if t:
        table=tables.setdefault(k,np.zeros((2,6),dtype=int));table[0,y[0]]+=1;table[1,y[1]]+=1
results={'most_common':metrics(np.tile(global_modes,((~mask).sum(),1))),'conditional':metrics(np.array([tables[k].argmax(axis=1) if k in tables else global_modes for k,t in zip(K,mask) if not t]))}
for name,cls in [('mlp_history',MLP),('gru',GRU)]:
    model=cls();opt=torch.optim.Adam(model.parameters(),lr=.001);ids_train=np.flatnonzero(mask)
    for epoch in range(a.epochs):
        rng.shuffle(ids_train)
        for ids_batch in np.array_split(ids_train,max(1,len(ids_train)//256)):
            out=model(X[ids_batch]);loss=nn.functional.cross_entropy(out[:,:5],yt[ids_batch,0])+nn.functional.cross_entropy(out[:,5:],yt[ids_batch,1]);opt.zero_grad();loss.backward();opt.step()
    with torch.no_grad():out=model(X[~mask]);pred=torch.stack([out[:,:5].argmax(1),out[:,5:].argmax(1)],1).numpy()
    results[name]=metrics(pred)
report=dict(source=source,horizon_ms=100,train_matches=sorted(train_ids),test_matches=sorted(set(groups)-train_ids),training_samples=int(mask.sum()),test_samples=int((~mask).sum()),epochs=a.epochs,models=results,limitation='Match-separated evaluation; synthetic tests do not establish human prediction quality. Neural predictors are not deployed.')
Path(a.out).write_text(json.dumps(report,indent=2));print(json.dumps({k:{label:v[label]['macro_recall'] for label in ['movement','ability']} for k,v in results.items()}))
