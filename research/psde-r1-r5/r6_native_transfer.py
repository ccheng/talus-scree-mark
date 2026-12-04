"""R6 transfer from unchanged simulated training to actual native raw detections."""
import json,sys,time
import numpy as np,torch
from torch import nn
from r6_probe import generate,Net,score
def features(a):
 dx=np.abs(a[:,None,0]-a[None,:,0]);dy=np.abs(a[:,None,1]-a[None,:,1]);d=np.hypot(dx,dy)
 np.fill_diagonal(d,99);np.fill_diagonal(dx,99);np.fill_diagonal(dy,99)
 pitch=np.clip(np.median(np.min(np.where(d>.012,d,99),axis=1)),.019,.047)
 h=(dy<.23*pitch)&(dx>.45*pitch)&(dx<4.5*pitch);v=(dx<.23*pitch)&(dy>.45*pitch)&(dy<4.5*pitch)
 local=np.stack([h.sum(1)/10,v.sum(1)/10,(h*a[None,:,4]).sum(1)/np.maximum(1,h.sum(1)),(v*a[None,:,4]).sum(1)/np.maximum(1,v.sum(1)),(d<.4*pitch).sum(1)/3,a[:,2]/pitch,np.max(np.where(d<.4*pitch,a[None,:,3],0),axis=1)],1)
 return np.concatenate([a,local],1).astype(np.float32)
def metrics(pred,page):
 t=page['tokens'];y=np.array([v['label'] for v in t]);q=score(pred[None],y[None])
 # Full question coverage requires every ground-truth site present AND correct
 # type; this is not a recovered lattice or a correctly grouped question.
 covered={v['truthIndex'] for i,v in enumerate(t) if v['truthIndex'] is not None and pred[i]==v['label']}
 groups={}
 for i,v in enumerate(page['truth']):groups.setdefault(v['item'],set()).add(i)
 q['all_sites_type_correct_groups']=sum(v<=covered for v in groups.values());q['truth_groups']=len(groups)
 q['missing_before_classifier']=page['missing']
 return q
def main():
 pages=json.load(open(sys.argv[1]));x,y,c,_=generate(6101,240,False)
 X=torch.from_numpy(x);Y=torch.from_numpy(y);C=torch.from_numpy(c);out={'scope':'synthetic raster holdout, actual native raw detector features; no native training or tuning; approximate simulator bridge; no grading or missing-site inference','pages':[]}
 models={}
 for name,att,cnt in [('mlp',False,False),('attention',True,False),('attention_counts',True,True)]:
  torch.manual_seed(6105);r=np.random.default_rng(6106);model=Net(att,cnt);opt=torch.optim.AdamW(model.parameters(),lr=.003)
  for ep in range(8):
   model.train()
   for ids in torch.randperm(len(X)).split(16):
    xx,yy,cc=X[ids],Y[ids],C[ids].clone()
    if cnt:
     mode=r.random(len(ids));cc[mode<.2]=0;bad=(mode>=.2)&(mode<.4);cc[bad,:2]=(cc[bad,:2]+torch.from_numpy(r.uniform(-.35,.35,(int(bad.sum()),2)).astype(np.float32))).clamp(0,1.4)
    loss=nn.functional.cross_entropy(model(xx,yy==-100,cc).reshape(-1,3),yy.reshape(-1),weight=torch.tensor([1.8,1.,1.]),ignore_index=-100);opt.zero_grad();loss.backward();opt.step()
  models[name]=model.eval()
 for page in pages:
  if not page.get('tokens'):out['pages'].append({'family':page['family'],'kind':page['kind'],'status':'no-tokens'});continue
  a=features(np.array([t['features'] for t in page['tokens']],np.float32));t=torch.from_numpy(a[None]);mask=torch.zeros((1,len(a)),dtype=torch.bool)
  expected=page['expected'];c=torch.tensor([[expected['mc']/10,expected['nr']/3,1]],dtype=torch.float32)
  row={'family':page['family'],'kind':page['kind'],'native_tokens':len(a),'established':page['established'],'models':{}}
  p=np.where((a[:,3]<.61)|((a[:,11]>0)&(a[:,3]+.08<a[:,13])),0,np.where(.7*(a[:,8]-a[:,7])+.4*(a[:,4]-.5)+.25*(a[:,10]-.5)>0,2,1))
  row['models']['rule']=metrics(p,page)
  for name,m in models.items():
   with torch.no_grad():
    start=time.perf_counter();p=m(t,mask,c).argmax(-1).numpy()[0];elapsed=(time.perf_counter()-start)*1000
    q=metrics(p,page);q['cpu_ms_page']=elapsed
    perm=np.random.default_rng(6107).permutation(len(a));pp=m(t[:,perm],mask,c).argmax(-1).numpy()[0][np.argsort(perm)];q['permutation_changed']=int((p!=pp).sum())
    if name=='attention_counts':
     q['wrong_counts']={}
     for k,cc in [('absent',torch.zeros_like(c)),('under',torch.tensor([[.2,0,1.]])),('over',torch.tensor([[1.2,2.,1.]]))]:
      v=m(t,mask,cc).argmax(-1).numpy()[0];q['wrong_counts'][k]={**metrics(v,page),'changed_tokens':int((v!=p).sum())}
    row['models'][name]=q
  out['pages'].append(row)
  print('R6_NATIVE_TRANSFER '+json.dumps(row),flush=True)
 json.dump(out,open(sys.argv[2],'w'),indent=2)
if __name__=='__main__':main()
