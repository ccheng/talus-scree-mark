"""R6 feature-token feasibility; simulated detections, no actual image qualification."""
import json,sys,time,hashlib
import numpy as np,torch
from torch import nn
N=128; seeds=[6101,6102,6103]; sizes=[240,100,100]; torch.set_num_threads(2)
def generate(seed,n,ood):
 r=np.random.default_rng(seed); X=np.zeros((n,N,14),np.float32); Y=np.full((n,N),-100,np.int64); C=np.zeros((n,3),np.float32); missing=0
 for i in range(n):
  mc=int(r.integers(4,8)); nr=int(r.integers(1,3)); p=r.uniform(.024,.035) if not ood else r.uniform(.019,.040); a=[]; y=[]; flip=r.integers(2)
  def add(x,z,k,s):
   nonlocal missing
   if r.random()<(.08 if not ood else .17):missing+=1;return
   x+=r.normal(0,p*.06);z+=r.normal(0,p*.06)
   if ood:x+=.11*(z-.5)
   wrong=r.random()<(.18 if not ood else .34);digit=(k==2)!=wrong;g=r.uniform(.58,.98) if digit else r.uniform(.02,.42)
   f=[x,z,r.uniform(.26,.39)*p,r.uniform(.66,1),g,s/10 if not wrong else r.random(),r.uniform(0,.18)];a.append(f);y.append(k)
   if r.random()<(.08 if not ood else .15):
    b=f.copy();b[0]+=r.normal(0,p*.15);b[1]+=r.normal(0,p*.15);b[2]*=r.uniform(.65,1.35);b[3]*=r.uniform(.4,.8);a.append(b);y.append(0)
  for j in range(mc):
   for c in range(5):add((.12 if ood else [.10,.60][flip])+c*p,.12+j*p*1.36,1,c)
  for g in range(nr):
   for c in range(4):
    for j in range(10):add((.16 if ood else [.56,.10][flip])+(g*5.2+c)*p,(.53 if ood else .15)+j*p,2,j)
  for j in range(int(r.integers(3,9))):
   a.append([*r.uniform(.08,.92,2),r.uniform(.12,.48)*p,r.uniform(.12,.9),r.random(),r.random(),r.uniform(0,.7)]);y.append(0)
  assert len(a)<=N
  perm=r.permutation(len(a));a=np.array(a,np.float32)[perm];y=np.array(y)[perm];m=len(y)
  dx=np.abs(a[:,None,0]-a[None,:,0]);dy=np.abs(a[:,None,1]-a[None,:,1]);d=np.hypot(dx,dy);np.fill_diagonal(d,99);np.fill_diagonal(dx,99);np.fill_diagonal(dy,99)
  pitch=np.clip(np.median(np.min(np.where(d>.012,d,99),axis=1)),.019,.047);h=(dy<.23*pitch)&(dx>.45*pitch)&(dx<4.5*pitch);v=(dx<.23*pitch)&(dy>.45*pitch)&(dy<4.5*pitch)
  local=np.stack([h.sum(1)/10,v.sum(1)/10,(h*a[None,:,4]).sum(1)/np.maximum(1,h.sum(1)),(v*a[None,:,4]).sum(1)/np.maximum(1,v.sum(1)),(d<.4*pitch).sum(1)/3,a[:,2]/pitch,np.max(np.where(d<.4*pitch,a[None,:,3],0),axis=1)],1)
  X[i,:m]=np.concatenate([a,local],1);Y[i,:m]=y;C[i]=[mc/10,nr/3,1]
 return X,Y,C,missing
class Net(nn.Module):
 def __init__(self,att,cnt):
  super().__init__();self.att=att;self.cnt=cnt;self.inp=nn.Linear(17 if cnt else 14,24);self.body=nn.TransformerEncoder(nn.TransformerEncoderLayer(24,4,48,dropout=0,batch_first=True,norm_first=True),1,enable_nested_tensor=False) if att else nn.Sequential(nn.Linear(24,48),nn.ReLU(),nn.Linear(48,24),nn.ReLU());self.out=nn.Linear(24,3)
 def forward(self,x,m,c):
  if self.cnt:x=torch.cat([x,c[:,None,:].expand(-1,x.shape[1],-1)],-1)
  x=self.inp(x);x=self.body(x,src_key_padding_mask=m) if self.att else self.body(x);return self.out(x)
def score(p,y):
 ok=y!=-100;real=y>0;junk=y==0
 return dict(tokens=int(ok.sum()),correct=int(((p==y)&ok).sum()),junk=int(junk.sum()),false_admitted=int(((p>0)&junk).sum()),real=int(real.sum()),real_rejected=int(((p==0)&real).sum()),wrong_type=int(((p>0)&real&(p!=y)).sum()),exact_pages=int(np.all((p==y)|~ok,axis=1).sum()),pages=len(y))
def main():
 ds={k:generate(s,n,k=='ood') for k,s,n in zip(['train','test','ood'],seeds,sizes)};out={'protocol':'simulated detections; no missing coordinate predictions','seeds':seeds,'sizes':sizes,'hashes':{k:hashlib.sha256(b''.join(a.tobytes() for a in d[:3])).hexdigest() for k,d in ds.items()},'missing':{k:d[3] for k,d in ds.items()},'models':{}}
 out['rule']={k:score(np.where((x[:,:,3]<.61)|((x[:,:,11]>0)&(x[:,:,3]+.08<x[:,:,13])),0,np.where(.7*(x[:,:,8]-x[:,:,7])+.4*(x[:,:,4]-.5)+.25*(x[:,:,10]-.5)>0,2,1)),y) for k,(x,y,c,_) in ds.items() if k!='train'}
 for name,att,cnt in [('mlp',False,False),('attention',True,False),('attention_counts',True,True)]:
  torch.manual_seed(6105);r=np.random.default_rng(6106);model=Net(att,cnt);opt=torch.optim.AdamW(model.parameters(),lr=.003);x,y,c,_=ds['train'];X=torch.from_numpy(x);Y=torch.from_numpy(y);C=torch.from_numpy(c);start=time.perf_counter()
  for ep in range(8):
   model.train()
   for ids in torch.randperm(len(X)).split(16):
    xx,yy,cc=X[ids],Y[ids],C[ids].clone()
    if cnt:
     mode=r.random(len(ids));cc[mode<.2]=0;bad=(mode>=.2)&(mode<.4);cc[bad,:2]=(cc[bad,:2]+torch.from_numpy(r.uniform(-.35,.35,(int(bad.sum()),2)).astype(np.float32))).clamp(0,1.4)
    loss=nn.functional.cross_entropy(model(xx,yy==-100,cc).reshape(-1,3),yy.reshape(-1),weight=torch.tensor([1.8,1.,1.]),ignore_index=-100);opt.zero_grad();loss.backward();opt.step()
  res={'parameters':sum(p.numel() for p in model.parameters()),'train_seconds':time.perf_counter()-start,'splits':{}};model.eval()
  def predict(x,y,c):
   with torch.no_grad():return torch.cat([model(torch.from_numpy(x[i:i+16]),torch.from_numpy(y[i:i+16]==-100),torch.from_numpy(c[i:i+16])) for i in range(0,len(x),16)]).numpy()
  for k in ['test','ood']:
   x,y,c,_=ds[k];start=time.perf_counter();logits=predict(x,y,c);pred=logits.argmax(-1);z={'correct_counts':score(pred,y),'cpu_ms_page':(time.perf_counter()-start)*1000/len(x)}
   if cnt:
    for case,cc in [('absent',np.zeros_like(c)),('undercount',np.tile([.2,0,1],(len(c),1)).astype(np.float32)),('overcount',np.tile([1.2,1.3,1],(len(c),1)).astype(np.float32))]:
     q=predict(x,y,cc).argmax(-1);z[case]={**score(q,y),'changed_tokens':int(((q!=pred)&(y!=-100)).sum())}
   perm=r.permutation(N);q=predict(x[:,perm],y[:,perm],c)[:,np.argsort(perm)];z['permutation_changed']=int(((q.argmax(-1)!=pred)&(y!=-100)).sum());z['permutation_max_logit_delta']=float(np.max(np.abs(q[y!=-100]-logits[y!=-100])));res['splits'][k]=z
  out['models'][name]=res;print(name,json.dumps(res),flush=True);open(sys.argv[1],'w').write(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
