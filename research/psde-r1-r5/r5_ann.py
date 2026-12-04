"""R5a-c: frozen common benchmark; no held-out model or threshold selection."""
import json,sys,time
import numpy as np,torch
from torch import nn
from r5_common import dataset,fingerprint,features,FONTS,S
EXPECTED={'train':'b8bf20ecf98a9ef572e6d02402e2c020357d2273e83edb658a862989ec8e33ff','cal':'73af91be04d333534f63b454c2174e339dd4fc66ed477d464534e59bb84750af','test':'694b9777c6748e3f5e8eb1687f68023f537968b5cd096bf235c053c81c9c82ef','renderer':'8e729d7ce643b7a1edd559be5c5dd353d9341215afff365bf71efb02297dbd5e'}
torch.set_num_threads(2)
class MLP(nn.Module):
 def __init__(self,dim,width,joint):
  super().__init__();self.body=nn.Sequential(nn.Linear(dim,width),nn.ReLU(),nn.Linear(width,96),nn.ReLU(),nn.Linear(96,64),nn.ReLU());self.cls=nn.Linear(64,37);self.joint=joint
  if joint:self.geo=nn.Linear(64,4);self.valid=nn.Linear(64,1)
 def forward(self,x):
  h=self.body(x);return self.cls(h),self.geo(h).sigmoid() if self.joint else None,self.valid(h).squeeze(1) if self.joint else None
def evaluate(d,p,m,v,g,t,q):
 good=d['valid'];accept=(m>=t)&(v>=q)
 o={'valid':int(good.sum()),'correct':int(((p==d['y'])&good).sum()),'accepted':int((accept&good).sum()),'wrong_accepted':int((accept&good&(p!=d['y'])).sum()),'negative_nonempty_accepted':{k:[int((accept&(p!=36)&(d['kind']==k)).sum()),int((d['kind']==k).sum())] for k in ['unknown','marked','broken']}}
 if g is not None:
  e=(g[good]-d['geometry'][good])*S;c=np.linalg.norm(e[:,:2],axis=1);o['center_mean_px']=float(c.mean());o['center_p95_px']=float(np.quantile(c,.95));o['radius_mae_px']=float(np.abs(e[:,2:]).mean())
 return o
def main():
 ds={k:dataset(k) for k in FONTS};assert {k:fingerprint(d) for k,d in ds.items()}==EXPECTED,'benchmark mismatch'
 pix={k:((255-d['x'].astype(np.float32))/255).reshape(-1,S*S) for k,d in ds.items()};hog={k:features(d['x']).astype(np.float32) for k,d in ds.items()};out={'dataset_sha256':EXPECTED,'epochs':30,'seed':2026120405,'threads':2,'models':{}}
 for name,kind,joint in [('R5a_raw','raw',False),('R5b_hog','hog',False),('R5c_joint','both',True)]:
  torch.manual_seed(2026120405);data={k:torch.from_numpy(pix[k] if kind=='raw' else hog[k] if kind=='hog' else np.hstack([pix[k],hog[k]])) for k in ds};tr=ds['train'];X=data['train'];y=torch.from_numpy(tr['y']);valid=torch.from_numpy(tr['valid']);geo=torch.from_numpy(tr['geometry']);model=MLP(X.shape[1],128,joint);opt=torch.optim.AdamW(model.parameters(),lr=.002,weight_decay=.0001);eligible=torch.arange(len(y)) if joint else torch.where(valid)[0];start=time.perf_counter()
  for ep in range(30):
   model.train()
   for ids in eligible[torch.randperm(len(eligible))].split(128):
    p,g,v=model(X[ids]);ok=valid[ids];loss=nn.functional.cross_entropy(p[ok],y[ids][ok]) if ok.any() else p.sum()*0
    if joint:loss=loss+nn.functional.binary_cross_entropy_with_logits(v,ok.float())+4*nn.functional.smooth_l1_loss(g[ok],geo[ids][ok],beta=.04)
    opt.zero_grad();loss.backward();opt.step()
  train_s=time.perf_counter()-start;model.eval()
  def predict(k):
   with torch.no_grad():
    p,g,v=model(data[k]);s=p.numpy();ids=np.argsort(s,axis=1);margin=s[np.arange(len(s)),ids[:,-1]]-s[np.arange(len(s)),ids[:,-2]];return ids[:,-1],margin,v.sigmoid().numpy() if joint else np.ones(len(s)),g.numpy() if joint else None
  cp,cm,cv,cg=predict('cal');cal=ds['cal'];ok=cal['valid'];best=None
  for t in np.unique(np.quantile(cm[ok],np.linspace(0,1,201))):
   for q in (np.linspace(.1,.99,45) if joint else [0.]):
    accept=(cm>=t)&(cv>=q);k=accept&ok
    if any((k&(cal['family']==f)).sum()<30 or np.mean(cp[k&(cal['family']==f)]==cal['y'][k&(cal['family']==f)])<.99 for f in FONTS['cal']):continue
    if joint and any(np.mean((accept&(cp!=36))[cal['kind']==z])>.05 for z in ['unknown','marked','broken']):continue
    if best is None or int(k.sum())>best[0]:best=(int(k.sum()),float(t),float(q))
  thresholds=best[1:] if best else (np.inf,np.inf);r={'parameters':sum(p.numel() for p in model.parameters()),'train_seconds':train_s,'thresholds':list(thresholds) if best else None,'results':{}}
  for k in ['cal','test','renderer']:
   pred=predict(k);r['results'][k]=evaluate(ds[k],*pred,*thresholds)
   r['results'][k]['class_margin_curve']=[{'margin':t,**evaluate(ds[k],*pred,t,0)} for t in [0,1,2,3,4,5,6]]
  with torch.no_grad():
   x=data['test'][:128];model(x);start=time.perf_counter()
   for _ in range(100):model(x)
   r['cpu_batch_us_per_sample']=(time.perf_counter()-start)*1e6/(100*len(x))
  out['models'][name]=r;print(name,json.dumps({k:v for k,v in r.items() if k!='results'}),flush=True)
  for k in ['cal','test','renderer']:print(k,{a:b for a,b in r['results'][k].items() if a!='class_margin_curve'},flush=True)
  open(sys.argv[1] if len(sys.argv)>1 else 'r5_ann_results.json','w').write(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
