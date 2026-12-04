"""R5 frozen comparative baseline; procedural machine printing, no personal data."""
import hashlib,json,string,subprocess,sys
from functools import lru_cache
import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from sklearn.svm import LinearSVC
LABELS=string.digits+string.ascii_uppercase+'_'
S=32; SS=3
FONTS={'train':['DejaVu Sans','DejaVu Serif','Liberation Sans','Noto Sans','Carlito','Charis SIL'],'cal':['Lato','Cantarell'],'test':['Go','Andika','Bitstream Charter'],'renderer':['hershey-simplex','hershey-complex','hershey-triplex']}
SEEDS={'train':20261204041,'cal':20261204042,'test':20261204043,'renderer':20261204044}
@lru_cache(None)
def fontpath(f):
 p,n=subprocess.check_output(['fc-match','-f','%{file}\n%{family}',f],text=True).split('\n',1)
 if f.casefold() not in n.casefold():raise ValueError((f,n))
 return p
@lru_cache(None)
def font(f,size):return ImageFont.truetype(fontpath(f),size)
def draw(f,ch,rng,negative=None):
 cx,cy=rng.uniform(13.5,18.5,2);rx=rng.uniform(10,12.8);ry=rx*rng.uniform(.78,1.10)
 ring=int(rng.integers(10,65));stroke=int(rng.integers(3,6));fg=int(rng.integers(0,75));size=float(rng.uniform(15,21));gx,gy=np.array([cx,cy])+rng.uniform(-1.4,1.4,2)
 if f.startswith('hershey-'):
  a=np.full((S*SS,S*SS),245,np.uint8);c=(round(cx*SS),round(cy*SS));axes=(round(rx*SS),round(ry*SS));cv2.ellipse(a,c,axes,0,0,360,ring,stroke,cv2.LINE_AA)
  if ch!='_':
   face={'hershey-simplex':cv2.FONT_HERSHEY_SIMPLEX,'hershey-complex':cv2.FONT_HERSHEY_COMPLEX,'hershey-triplex':cv2.FONT_HERSHEY_TRIPLEX}[f]
   thick=max(1,round(size/6));scale=size*SS/22; (w,h),base=cv2.getTextSize(ch,face,scale,thick);cv2.putText(a,ch,(round(gx*SS-w/2),round(gy*SS+h/2)),face,scale,fg,thick,cv2.LINE_AA)
  im=Image.fromarray(a)
 else:
  im=Image.new('L',(S*SS,S*SS),245);d=ImageDraw.Draw(im);d.ellipse(tuple(v*SS for v in (cx-rx,cy-ry,cx+rx,cy+ry)),outline=ring,width=stroke)
  if ch!='_':
   ft=font(f,int(size*SS));b=d.textbbox((0,0),ch,font=ft);d.text((gx*SS-(b[0]+b[2])/2,gy*SS-(b[1]+b[3])/2),ch,font=ft,fill=fg)
 d=ImageDraw.Draw(im)
 if negative=='marked':d.line([(int((cx-rx*.7)*SS),int((cy-ry*.55)*SS)),(int((cx+rx*.7)*SS),int((cy+ry*.65)*SS))],fill=12,width=int(rng.integers(7,15)))
 if negative=='broken':d.rectangle((int((cx+rx*.45)*SS),int((cy-ry-1)*SS),int((cx+rx+2)*SS),int((cy+ry*.25)*SS)),fill=245)
 im=im.filter(ImageFilter.GaussianBlur(float(rng.uniform(.25,2.2))));a=np.asarray(im.resize((S,S),Image.Resampling.LANCZOS),dtype=np.float32);xx,yy=np.meshgrid(np.linspace(-1,1,S),np.linspace(-1,1,S))
 a=np.clip(a+rng.uniform(-30,30)*xx+rng.uniform(-20,20)*yy+rng.normal(0,4,a.shape),0,255).astype('uint8')
 return a,np.array([cx/S,cy/S,rx/S,ry/S],np.float32)
def dataset(split):
 rng=np.random.default_rng(SEEDS[split]);images=[];labels=[];geo=[];family=[];valid=[];kinds=[]
 n=16 if split=='train' else 12
 unknown={'train':'@#$%&','cal':'!?+-','test':'[]{}=~','renderer':'<>:;^*'}[split]
 def add(f,ch,kind):
  x,g=draw(f,ch,rng,None if kind=='valid' else kind);images.append(x);labels.append(LABELS.index(ch) if kind=='valid' else -1);geo.append(g);family.append(f);valid.append(kind=='valid');kinds.append(kind)
 for f in FONTS[split]:
  for ch in LABELS:
   for _ in range(n):add(f,ch,'valid')
  for kind in ['unknown','marked','broken']:
   for _ in range(60):add(f,rng.choice(list(unknown if kind=='unknown' else LABELS[:-1])),kind)
 return dict(x=np.array(images),y=np.array(labels),geometry=np.array(geo),family=np.array(family),valid=np.array(valid),kind=np.array(kinds))
def fingerprint(d):
 h=hashlib.sha256()
 for k in ['x','y','geometry','family','valid','kind']:h.update(d[k].tobytes())
 return h.hexdigest()
def features(a):
 h=cv2.HOGDescriptor((S,S),(16,16),(8,8),(8,8),9);return np.array([h.compute(x).ravel() for x in a])
def metrics(d,p,margin,threshold):
 v=d['valid'];accepted=margin>=threshold
 return {'valid':int(v.sum()),'correct':int(((p==d['y'])&v).sum()),'accepted':int((accepted&v).sum()),'wrong_accepted':int((accepted&v&(p!=d['y'])).sum()),'negative_nonempty_accepted':{k:[int((accepted&(p!=36)& (d['kind']==k)).sum()),int((d['kind']==k).sum())] for k in ['unknown','marked','broken']}}
def main():
 ds={k:dataset(k) for k in FONTS};tr=ds['train'];m=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(features(tr['x'][tr['valid']]),tr['y'][tr['valid']])
 def predict(d):
  scores=m.decision_function(features(d['x']));order=np.argsort(scores,axis=1);return order[:,-1],scores[np.arange(len(scores)),order[:,-1]]-scores[np.arange(len(scores)),order[:,-2]]
 cal=ds['cal'];p,margin=predict(cal);v=cal['valid'];grid=np.unique(np.quantile(margin[v],np.linspace(0,1,201)));feasible=[]
 for t in grid:
  k=v&(margin>=t)
  if all((k&(cal['family']==f)).sum()>=30 and np.mean(p[k&(cal['family']==f)]==cal['y'][k&(cal['family']==f)])>=.99 for f in FONTS['cal']):feasible.append(t)
 threshold=min(feasible) if feasible else np.inf
 out={'protocol':'R5 common benchmark v1; test/renderer not used for threshold selection; same generator except independent OpenCV stroke-font renderer','font_files':{f:hashlib.sha256(open(fontpath(f),'rb').read()).hexdigest() for k in ['train','cal','test'] for f in FONTS[k]},'seeds':SEEDS,'splits':{k:{'samples':len(d['x']),'valid':int(d['valid'].sum()),'sha256':fingerprint(d)} for k,d in ds.items()},'threshold':float(threshold) if np.isfinite(threshold) else None,'svm_parameter_count':int(m.coef_.size+m.intercept_.size),'results':{}}
 for k in ['cal','test','renderer']:
  d=ds[k];p,mar=predict(d);out['results'][k]={'frozen':metrics(d,p,mar,threshold),'risk_coverage':[metrics(d,p,mar,t) for t in [0,.25,.5,.75,1,1.5,2]]}
 print(json.dumps(out,indent=2));open(sys.argv[1] if len(sys.argv)>1 else 'r5_common_results.json','w').write(json.dumps(out,indent=2)+'\n')
if __name__=='__main__':main()
