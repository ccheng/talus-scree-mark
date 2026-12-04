"""R5d: compact ViT and CNN controls on the frozen R5 benchmark."""
import json,sys,time
import numpy as np,torch
from torch import nn
from r5_common import dataset,fingerprint,FONTS,S
from r5_ann import EXPECTED,evaluate
class ViT(nn.Module):
 def __init__(self):
  super().__init__();d=48;self.patch=nn.Conv2d(1,d,8,stride=8);self.pos=nn.Parameter(torch.zeros(1,16,d));nn.init.normal_(self.pos,std=.02);self.enc=nn.TransformerEncoder(nn.TransformerEncoderLayer(d,4,96,dropout=.05,batch_first=True,activation='gelu',norm_first=True),2,enable_nested_tensor=False);self.head=nn.Sequential(nn.LayerNorm(d),nn.Flatten(),nn.Linear(d*16,37))
 def forward(self,x):return self.head(self.enc(self.patch(x).flatten(2).transpose(1,2)+self.pos))
class CNN(nn.Module):
 def __init__(self):
  super().__init__();self.net=nn.Sequential(nn.Conv2d(1,16,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(16,24,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(24,32,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Flatten(),nn.Linear(512,96),nn.ReLU(),nn.Linear(96,37))
 def forward(self,x):return self.net(x)
def main():
 torch.set_num_threads(2);ds={k:dataset(k) for k in FONTS};assert {k:fingerprint(d) for k,d in ds.items()}==EXPECTED
 data={k:torch.from_numpy((255-d['x'].astype(np.float32))/255)[:,None] for k,d in ds.items()};tr=ds['train'];X=data['train'];y=torch.from_numpy(tr['y']);eligible=torch.where(torch.from_numpy(tr['valid']))[0];out={'dataset_sha256':EXPECTED,'epochs':30,'seed':2026120406,'models':{}}
 for name,cls in [('common_cnn',CNN),('compact_vit',ViT)]:
  if len(sys.argv)>2 and sys.argv[2]!=name:continue
  torch.manual_seed(2026120406);model=cls();opt=torch.optim.AdamW(model.parameters(),lr=.002,weight_decay=.0001);start=time.perf_counter()
  for ep in range(30):
   model.train()
   for ids in eligible[torch.randperm(len(eligible))].split(128):
    loss=nn.functional.cross_entropy(model(X[ids]),y[ids]);opt.zero_grad();loss.backward();opt.step()
  train_s=time.perf_counter()-start;model.eval()
  def predict(k):
   with torch.no_grad():
    p=torch.cat([model(x) for x in data[k].split(256)]).numpy();order=np.argsort(p,axis=1);return order[:,-1],p[np.arange(len(p)),order[:,-1]]-p[np.arange(len(p)),order[:,-2]],np.ones(len(p)),None
  cp,cm,_,_=predict('cal');c=ds['cal'];ok=c['valid'];feasible=[]
  for t in np.unique(np.quantile(cm[ok],np.linspace(0,1,201))):
   k=ok&(cm>=t)
   if all((k&(c['family']==f)).sum()>=30 and np.mean(cp[k&(c['family']==f)]==c['y'][k&(c['family']==f)])>=.99 for f in FONTS['cal']):feasible.append(t)
  t=min(feasible) if feasible else np.inf;r={'parameters':sum(p.numel() for p in model.parameters()),'train_seconds':train_s,'threshold':float(t) if np.isfinite(t) else None,'results':{}}
  for k in ['cal','test','renderer']:
   pred=predict(k);r['results'][k]=evaluate(ds[k],*pred,t,0);r['results'][k]['class_margin_curve']=[{'margin':v,**evaluate(ds[k],*pred,v,0)} for v in [0,1,2,3,4,5,6]]
  with torch.no_grad():
   x=data['test'][:128];model(x);start=time.perf_counter()
   for _ in range(100):model(x)
   r['cpu_batch_us_per_sample']=(time.perf_counter()-start)*1e6/(100*len(x))
  out['models'][name]=r;print(name,json.dumps({k:v for k,v in r.items() if k!='results'}),flush=True)
  for k in ['cal','test','renderer']:print(k,{a:b for a,b in r['results'][k].items() if a!='class_margin_curve'},flush=True)
  open(sys.argv[1] if len(sys.argv)>1 else 'r5_vit_results.json','w').write(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
