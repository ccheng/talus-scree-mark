"""R5e fixed feature fusion; unchanged R5 corpus, linear SVM and calibration."""
import json,sys,time,math
import numpy as np,cv2
from sklearn.svm import LinearSVC
from r5_common import dataset,fingerprint,features,FONTS,metrics,S
EXPECTED={'train':'b8bf20ecf98a9ef572e6d02402e2c020357d2273e83edb658a862989ec8e33ff','cal':'73af91be04d333534f63b454c2174e339dd4fc66ed477d464534e59bb84750af','test':'694b9777c6748e3f5e8eb1687f68023f537968b5cd096bf235c053c81c9c82ef','renderer':'8e729d7ce643b7a1edd559be5c5dd353d9341215afff365bf71efb02297dbd5e'}
DIRS=[(0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]
cv2.setNumThreads(1)
def masks(x):return np.stack([cv2.threshold(a,0,1,cv2.THRESH_BINARY_INV|cv2.THRESH_OTSU)[1] for a in x]).astype(np.uint8)
def runs(b):
 # Inclusive foreground length; DP on rows/columns, vectorized across samples.
 z=np.zeros((len(b),S+2,S+2),np.uint8);out=[]
 for dy,dx in DIRS:
  z.fill(0)
  ys=range(S,0,-1) if dy>0 else range(1,S+1);xs=range(S,0,-1) if dx>0 else range(1,S+1)
  if dy==0:
   for x in xs:z[:,1:-1,x]=b[:,:,x-1]*(1+z[:,1:-1,x+dx])
  else:
   for y in ys:z[:,y,1:-1]=b[:,y-1,:]*(1+z[:,y+dy,1+dx:S+1+dx])
  a=z[:,1:-1,1:-1].astype(np.float32)*math.hypot(dy,dx)/S
  a=a.reshape(-1,4,8,4,8).transpose(0,1,3,2,4).reshape(-1,16,64)
  out.append(np.stack([a.mean(-1),a.max(-1),a.std(-1)],-1))
 return np.stack(out,2).reshape(len(b),384)
def morph(b):
 out=[]
 for k in (3,5,9):
  for kernel in [np.ones((1,k),np.uint8),np.ones((k,1),np.uint8),np.eye(k,dtype=np.uint8),np.fliplr(np.eye(k,dtype=np.uint8)).copy()]:
   a=np.stack([cv2.morphologyEx(x,cv2.MORPH_OPEN,kernel,borderType=cv2.BORDER_CONSTANT,borderValue=0) for x in b]);out.append(a.reshape(-1,4,8,4,8).mean((2,4)).reshape(-1,16))
 return np.concatenate(out,1).astype(np.float32)
def topo(b):
 out=[]
 for a in b:
  # Global plus centre 16x16 (not truth-aligned): component counts, holes,
  # largest areas, occupancy, Euler characteristic. 8-connected ink/4-connected background.
  v=[]
  for q in [a,a[8:24,8:24].copy()]:
   n,_,s,_=cv2.connectedComponentsWithStats(q,connectivity=8);m,lab,t,_=cv2.connectedComponentsWithStats(1-q,connectivity=4)
   edge=set(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]);holes=[t[i,4] for i in range(1,m) if i not in edge];areas=s[1:,4];size=q.size
   v.extend([(n-1)/10,len(holes)/10,(n-1-len(holes))/10,max(areas,default=0)/size,max(holes,default=0)/size,sum(holes)/size,q.mean()])
  out.append(v)
 return np.array(out,np.float32)
def main():
 ds={k:dataset(k) for k in FONTS} if len(sys.argv)<3 else {k:dict(np.load(sys.argv[2]+'/'+k+'.npz')) for k in FONTS};hashes={k:fingerprint(d) for k,d in ds.items()};assert hashes==EXPECTED,hashes
 print('FROZEN_MATCH',hashes,flush=True)
 groups={};timing={}
 for k,d in ds.items():
  start=time.perf_counter();h=features(d['x']);b=masks(d['x']);r=runs(b);m=morph(b);t=topo(b);groups[k]={'hog':h,'run':r,'morph':m,'topo':t};timing[k]=(time.perf_counter()-start)*1000/len(b)
 tr=ds['train'];valid=tr['valid'];norm={g:float(np.sqrt(np.mean(np.sum(x[valid]**2,axis=1)))) for g,x in groups['train'].items()};assert min(norm.values())>0
 arms={'control':['hog'],'A_run':['run'],'B_hog_run':['hog','run'],'C_hog_morph':['hog','morph'],'D_hog_run_topo':['hog','run','topo']};out={'dataset_sha256':hashes,'group_train_rms':norm,'feature_ms_per_image_all_groups':timing,'models':{}}
 for name,gs in arms.items():
  x={k:np.concatenate([a[g]*(norm['hog']/norm[g]/math.sqrt(len(gs))) for g in gs],1) for k,a in groups.items()};start=time.perf_counter();model=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(x['train'][valid],tr['y'][valid]);train_s=time.perf_counter()-start
  def predict(k):
   s=model.decision_function(x[k]);order=np.argsort(s,axis=1);return order[:,-1],s[np.arange(len(s)),order[:,-1]]-s[np.arange(len(s)),order[:,-2]]
  p,margin=predict('cal');cal=ds['cal'];v=cal['valid'];feasible=[]
  for t in np.unique(np.quantile(margin[v],np.linspace(0,1,201))):
   a=v&(margin>=t)
   if all((a&(cal['family']==f)).sum()>=30 and np.mean(p[a&(cal['family']==f)]==cal['y'][a&(cal['family']==f)])>=.99 for f in FONTS['cal']):feasible.append(t)
  threshold=min(feasible) if feasible else np.inf
  record={'features':x['train'].shape[1],'parameters':int(model.coef_.size+model.intercept_.size),'train_s':train_s,'threshold':float(threshold) if np.isfinite(threshold) else None,'results':{}}
  for k in ['cal','test','renderer']:
   p,m=predict(k);record['results'][k]={'frozen':metrics(ds[k],p,m,threshold),'risk_coverage':[metrics(ds[k],p,m,t) for t in [0,.25,.5,.75,1,1.5,2]]}
  out['models'][name]=record;print(name,json.dumps({k:v['frozen'] for k,v in record['results'].items()}),flush=True);open(sys.argv[1],'w').write(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
