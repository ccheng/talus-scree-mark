import json,string,subprocess,hashlib,sys
from functools import lru_cache
import numpy as np,cv2,torch
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from torch import nn
from sklearn.svm import LinearSVC
TRAIN=['DejaVu Sans','DejaVu Serif','Liberation Sans','Liberation Serif','Noto Sans','Noto Serif','Carlito','Charis SIL']; CAL=['Lato','Cantarell']; TEST=['Go','Andika','Bitstream Charter']
LABELS=string.digits+string.ascii_uppercase+'_'; S=32; SS=3
rng=np.random.default_rng(2026120402);torch.manual_seed(2026120402);torch.set_num_threads(2)
@lru_cache(None)
def path(f):
 p,family=subprocess.check_output(['fc-match','-f','%{file}\n%{family}',f],text=True).split('\n',1)
 if f.casefold() not in family.casefold():raise ValueError((f,family))
 return p
@lru_cache(None)
def font(f,sz):return ImageFont.truetype(path(f),sz)
def draw(f,ch,hard=False,negative=None):
 im=Image.new('L',(S*SS,S*SS),245);d=ImageDraw.Draw(im)
 cx,cy=rng.uniform(13.5,18.5,2);rx=rng.uniform(10,12.8);ry=rx*rng.uniform(.78,1.1)
 d.ellipse(tuple(v*SS for v in (cx-rx,cy-ry,cx+rx,cy+ry)),outline=int(rng.integers(10,65)),width=int(rng.integers(3,6)))
 if ch!='_':
  ft=font(f,int(rng.uniform(15,21)*SS));b=d.textbbox((0,0),ch,font=ft);gx,gy=np.array([cx,cy])+rng.uniform(-1.4,1.4,2)
  d.text((gx*SS-(b[0]+b[2])/2,gy*SS-(b[1]+b[3])/2),ch,font=ft,fill=int(rng.integers(0,75)))
 if negative=='marked':d.line([(int((cx-rx*.7)*SS),int((cy-ry*.55)*SS)),(int((cx+rx*.7)*SS),int((cy+ry*.65)*SS))],fill=12,width=int(rng.integers(7,15)))
 if negative=='broken':d.rectangle((int((cx+rx*.45)*SS),int((cy-ry-1)*SS),int((cx+rx+2)*SS),int((cy+ry*.25)*SS)),fill=245)
 im=im.filter(ImageFilter.GaussianBlur(float(rng.uniform(.25,2.2 if hard else 1.4))))
 a=np.asarray(im.resize((S,S),Image.Resampling.LANCZOS),dtype=np.float32);xx,yy=np.meshgrid(np.linspace(-1,1,S),np.linspace(-1,1,S))
 a=np.clip(a+rng.uniform(-30,30)*xx+rng.uniform(-20,20)*yy+rng.normal(0,4 if hard else 2,a.shape),0,255).astype('uint8')
 return a,np.array([cx/S,cy/S,rx/S,ry/S],np.float32)
def make(fs,n,hard):
 a=[];b=[];g=[];families=[]
 for f in fs:
  for i,ch in enumerate(LABELS):
   for _ in range(n):
    x,y=draw(f,ch,hard);a.append(x);b.append(i);g.append(y);families.append(f)
 return np.array(a),np.array(b),np.array(g),np.array(families)
def main():
 tr,y,gt,_=make(TRAIN,12,False);ca,yc,gc,fc=make(CAL,10,True);te,yt,ge,fe=make(TEST,12,True)
 neg=[];types=[]
 for f in TEST:
  for typ in ['unknown','marked','broken']:
   for j in range(40):
    ch=rng.choice(list('!?@#$%&+-=' if typ=='unknown' else LABELS[:-1]));x,_=draw(f,ch,True,typ);neg.append(x);types.append(typ)
 neg=np.array(neg);types=np.array(types)
 def hog(a):
  h=cv2.HOGDescriptor((32,32),(16,16),(8,8),(8,8),9);return np.array([h.compute(x).ravel() for x in a])
 sv=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(hog(tr),y)
 class Net(nn.Module):
  def __init__(self):
   super().__init__();self.enc=nn.Sequential(nn.Conv2d(1,12,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(12,24,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Conv2d(24,32,3,padding=1),nn.ReLU(),nn.MaxPool2d(2),nn.Flatten(),nn.Linear(32*4*4,96),nn.ReLU());self.cls=nn.Linear(96,len(LABELS));self.geo=nn.Linear(96,4)
  def forward(self,x):
   z=self.enc(x);return self.cls(z),self.geo(z).sigmoid()
 net=Net();opt=torch.optim.AdamW(net.parameters(),lr=.002);loss=nn.CrossEntropyLoss();mse=nn.SmoothL1Loss(beta=.04)
 def ten(x):return torch.from_numpy((255-x.astype(np.float32))/255)[:,None]
 X=ten(tr);Y=torch.from_numpy(y);G=torch.from_numpy(gt)
 for ep in range(10):
  net.train()
  for idx in torch.randperm(len(y)).split(128):
   logits,geo=net(X[idx]);l=loss(logits,Y[idx])+4*mse(geo,G[idx]);opt.zero_grad();l.backward();opt.step()
  if ep%2==1:print('epoch',ep+1,flush=True)
 net.eval()
 def cnn(x):
  with torch.no_grad():
   parts=[net(z) for z in ten(x).split(256)];return torch.cat([a for a,b in parts]).softmax(1).numpy(),torch.cat([b for a,b in parts]).numpy()
 def rank(scores):
  order=np.argsort(scores,axis=1);return order[:,-1],scores[np.arange(len(scores)),order[:,-1]]-scores[np.arange(len(scores)),order[:,-2]]
 def result(c,t,n,geometry=None):
  pc,mc=rank(c);pt,mt=rank(t);pn,mn=rank(n);good=[]
  for v in np.unique(mc):
   valid=True
   for f in CAL:
    k=(mc>=v)&(fc==f);valid &= k.sum()>=30 and np.mean(pc[k]==yc[k])>=.99
   if valid:good.append(v)
  threshold=min(good) if good else float('inf');keep=mt>=threshold;negkeep=(mn>=threshold)&(pn!=len(LABELS)-1)
  def group(mask):return dict(n=int(mask.sum()),correct=int(((pt==yt)&mask).sum()),accepted=int((keep&mask).sum()),wrong_accepted=int((keep&mask&(pt!=yt)).sum()))
  q=dict(threshold=float(threshold) if np.isfinite(threshold) else None,all=group(np.ones(len(yt),bool)),digits=group(yt<10),letters=group((yt>=10)&(yt<36)),by_font={f:group(fe==f) for f in TEST},negative_nonempty_accepted={t:[int((negkeep&(types==t)).sum()),int((types==t).sum())] for t in sorted(set(types))})
  if geometry is not None:
   e=(geometry-ge)*S;q['geometry']={'center_mae_px':float(np.mean(np.linalg.norm(e[:,:2],axis=1))),'center_p95_px':float(np.quantile(np.linalg.norm(e[:,:2],axis=1),.95)),'radius_mae_px':float(np.mean(np.abs(e[:,2:])))}
  return q
 cs=sv.decision_function(hog(ca));ts=sv.decision_function(hog(te));ns=sv.decision_function(hog(neg));cc,_=cnn(ca);tc,g=cnn(te);nc,_=cnn(neg)
 out={'train':len(tr),'cal':len(ca),'test':len(te),'negatives':len(neg),'parameters':sum(p.numel() for p in net.parameters()),'fonts':{f:hashlib.sha256(open(path(f),'rb').read()).hexdigest() for f in TRAIN+CAL+TEST},'svm':result(cs,ts,ns),'cnn':result(cc,tc,nc,g)}
 print(json.dumps(out,indent=2));open(sys.argv[1] if len(sys.argv)>1 else 'r5_joint_results.json','w').write(json.dumps(out,indent=2)+'\n')

if __name__ == "__main__": main()
