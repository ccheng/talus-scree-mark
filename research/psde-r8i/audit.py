"""R8i: diagnostic-only attribution and classifier transfer; no gate changes."""
import sys,json,hashlib,math,time
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np,cv2
from PIL import Image,ImageDraw
from sklearn.svm import LinearSVC
root=Path(__file__).parents[2]
def read(p):return json.load(open(p))
pages={p['family']:p for p in read(sys.argv[1])}
diag=read(sys.argv[2]);annotations=read(sys.argv[3]);crop=Path(sys.argv[4]);out=Path(sys.argv[5]);out.mkdir(exist_ok=True)
manifest={}
for name in ('r8c','r8d','r8e'):
 for p in read(root/'tests/acceptance/m4/fixtures'/f'{name}-layouts.json'):manifest[p['family']]=p
def importfile(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
R=importfile('r5',root/'research/psde-r1-r5/r5_common.py')
Q=importfile('r8e',root/'research/psde-r8e/qualify.py');A=Q.A
# R5 train/cal only, original generator and calibration rule.
old=read(root/'research/psde-r1-r5/r5_common_results.json')
train,cal=R.dataset('train'),R.dataset('cal')
fingerprints={k:R.fingerprint(d) for k,d in [('train',train),('cal',cal)]}
fonts={f:hashlib.sha256(Path(R.fontpath(f)).read_bytes()).hexdigest() for k in ('train','cal') for f in R.FONTS[k]}
exact=all(fingerprints[k]==old['splits'][k]['sha256'] for k in fingerprints) and all(fonts[f]==old['font_files'][f] for f in fonts)
model=LinearSVC(C=.2,max_iter=6000,random_state=1).fit(R.features(train['x'][train['valid']]),train['y'][train['valid']])
def predict(images):
 scores=model.decision_function(R.features(np.asarray(images)));order=np.argsort(scores,axis=1)
 return order[:,-1],scores[np.arange(len(scores)),order[:,-1]]-scores[np.arange(len(scores)),order[:,-2]]
p,m=predict(cal['x']);v=cal['valid'];grid=np.unique(np.quantile(m[v],np.linspace(0,1,201)));feasible=[]
for t in grid:
 k=v&(m>=t)
 if all((k&(cal['family']==f)).sum()>=30 and np.mean(p[k&(cal['family']==f)]==cal['y'][k&(cal['family']==f)])>=.99 for f in R.FONTS['cal']):feasible.append(t)
threshold=float(min(feasible)) if feasible else None
meta=dict(fingerprints=fingerprints,font_files=fonts,exact_corpus=exact,threshold=threshold,archived_threshold=old['threshold'],calibration=R.metrics(cal,p,m,threshold if threshold is not None else np.inf))
print('R8I_R5 '+json.dumps(meta),flush=True)
def project_boxes(family):
 f=manifest[family];p=pages[family]
 # Capture maps the rendered raster corners, not the abstract pt page edge.
 src=np.float32([[0,0],[1529,0],[1529,1979],[0,1979]])
 dst=np.float32([[q['x'],q['y']] for q in f['blank']['corners']])
 h=cv2.getPerspectiveTransform(src,dst);inv=np.linalg.inv(np.asarray(p['matrix']).reshape(3,3));m=inv@h
 result=[]
 for a in annotations[family]:
  x0,y0,x1,y1=a['box'];xy=np.array([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],float)*2.5
  xy=np.c_[xy,np.ones(4)]@m.T;xy=xy[:,:2]/xy[:,2,None]
  lo,hi=xy.min(0),xy.max(0);center=(lo+hi)/2
  result.append(dict(text=a['text'],box=[*lo.tolist(),*hi.tolist()],center=center.tolist()))
 return result
def intersection(a,b):return max(0,min(a[2],b[2])-max(a[0],b[0]))*max(0,min(a[3],b[3])-max(a[1],b[1]))
def area(a):return max(0,a[2]-a[0])*max(0,a[3]-a[1])
def box(g):x,y,w,h=g[:4];return [x-w/2,y-h/2,x+w/2,y+h/2]
def dist(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def glyph_oracle(r,printed):
 x,y,rad=r['x'],r['y'],r['radius'];region=[x-rad,y-rad,x+rad,y+rad]
 near=[a for a in printed if intersection(a['box'],region)>0]
 valid=[a for a in near if len(a['text'])==1 and dist(a['center'],[x,y])<=.75*rad]
 # Blank only if no actual printed text bounding box intersects the ring.
 if len(valid)==1 and len(near)==1:return valid[0]['text'],valid[0]
 if not near:return '_',None
 return None,None
def attribute(r,o,printed,expected_actual):
 g=o['g'];b=box(g);area_b=area(b);p=[a for a in printed if intersection(a['box'],b)>.12*max(.01,min(area_b,area(a['box'])))]
 close=[]
 for a in p:
  q=a['box'];ov=intersection(q,b);u=area(q)+area_b-ov
  if len(a['text'])==1 and u>0 and ov/u>=.35 and .5<=g[2]/max(.01,q[2]-q[0])<=2 and .5<=g[3]/max(.01,q[3]-q[1])<=2:close.append(a)
 if len(close)==1:
  a=close[0];label=a['text']
  if dist(a['center'],[r['x'],r['y']])>.75*r['radius']:cause='likely-spatial-misassociation'
  elif g[4]!=label:cause='likely-classification-error'
  elif label!=r['expected']:cause='genuine-conflicting-print'
  else:cause='ambiguous-trigger'
  return dict(cause=cause,printed=label,print_box=a['box'])
 if not p:
  return dict(cause='likely-nontext-segmentation',printed=None)
 if len(close)>1:return dict(cause='ambiguous-overlapping-glyphs',printed=None)
 return dict(cause='likely-fragment-or-merged-segmentation',printed=[a['text'] for a in p])
def psa(r,source):
 labels={o['g'][4] for o in r['observations'] if o['source']==source}
 return next(iter(labels)) if len(labels)==1 else None
rows=[];sites=[];images=[];cause=Counter();target_causes=Counter()
for d in diag:
 f=d['family'];printed=project_boxes(f);p=pages[f];truth=A.truth_groups(p)
 candidate=dict(kind=1,points=[[r['x'],r['y'],r['radius']] for r in d['rings']])
 matched=A.best_match(candidate,truth) is not None
 rec=dict(family=f,index=d['index'],split=d['split'],matched_true_mc=matched,directContradiction=d['directContradiction'],rowFile=d['rowFile'],rings=[],extra=[])
 tc=set()
 for r in d['rings']:
  actual,print_info=glyph_oracle(r,printed)
  rr=dict(r,actual_print=actual,print_info=print_info,psa_page=psa(r,'page'),psa_local=psa(r,'local'),attributions=[])
  for o in r['observations']:
   if not o['trigger']:continue
   result=attribute(r,o,printed,actual);rr['attributions'].append(dict(o,**result));cause[result['cause']]+=1;tc.add(result['cause'])
  sites.append(rr);images.append(np.asarray(Image.open(crop/r['file']).convert('L')));rec['rings'].append(rr)
 for o in d['extra']:
  g=o['g'];q={'x':g[0],'y':g[1],'radius':max(1,g[3]/2),'expected':'no-E'}
  a=attribute(q,o,printed,None);rec['extra'].append(dict(o,**a));cause[a['cause']]+=1;tc.add(a['cause'])
 for c in tc:target_causes[c]+=1
 rows.append(rec)
pred,margin=predict(images)
for r,k,m in zip(sites,pred,margin):
 r['r5_raw']=R.LABELS[int(k)];r['r5_margin']=float(m);r['r5_accepted']=r['r5_raw'] if threshold is not None and m>=threshold else None
def counts(sub,field):
 q=[r for r in sub if r['actual_print'] is not None and r['actual_print'] in R.LABELS]
 # An absent component observation is not a verified blank prediction.
 return dict(sites=len(q),accepted=sum(r[field] is not None for r in q),correct=sum(r[field]==r['actual_print'] for r in q),wrong=sum(r[field] is not None and r[field]!=r['actual_print'] for r in q),abstain=sum(r[field] is None for r in q))
# separate actual blank, letter, digit and other sites; label unknown is never scored.
buckets={'all':sites,'blank':[r for r in sites if r['actual_print']=='_'],'letters':[r for r in sites if r['actual_print'] in list('ABCDE')],'digits':[r for r in sites if r['actual_print'] in list('0123456789')]}
metrics={k:{a:counts(q,a) for a in ('psa_page','psa_local','r5_raw','r5_accepted')} for k,q in buckets.items()}
summary=dict(targets=len(rows),direct_contradictions=sum(r['directContradiction'] for r in rows),true_MC_targets=sum(r['matched_true_mc'] for r in rows),true_MC_contradictions=sum(r['matched_true_mc'] and r['directContradiction'] for r in rows),false_MC_contradictions=sum(not r['matched_true_mc'] and r['directContradiction'] for r in rows),observation_attribution=dict(cause),target_attribution=dict(target_causes),sites=len(sites),unknown_print=sum(r['actual_print'] is None or r['actual_print'] not in R.LABELS for r in sites),metrics=metrics)
# visual contact sheet of the actual measured ring crops, with oracle/prediction
# annotations below; this is for review, not input to any classifier.
cols=8;w=144;h=115
sheet=Image.new('RGB',(cols*w,math.ceil(len(sites)/cols)*h),'white');draw=ImageDraw.Draw(sheet)
for i,r in enumerate(sites):
 x=(i%cols)*w;y=(i//cols)*h;im=Image.open(crop/r['file']).resize((64,64),Image.Resampling.NEAREST).convert('RGB')
 sheet.paste(im,(x+40,y));draw.text((x+3,y+65),r['file'].replace('.pgm',''),fill='black')
 draw.text((x+3,y+81),f"print={r['actual_print']} P={r['psa_page']} L={r['psa_local']}",fill='black')
 draw.text((x+3,y+97),f"R5={r['r5_raw']} accepted={r['r5_accepted']}",fill='black')
sheet.save(out/'ring-contact-sheet.png')
(out/'results.json').write_text(json.dumps(dict(r5=meta,summary=summary,rows=rows),indent=2))
for r in rows:
 print('R8I_TARGET '+json.dumps(dict(family=r['family'],index=r['index'],matched_true_mc=r['matched_true_mc'],direct=r['directContradiction'],causes=dict(Counter(a['cause'] for s in r['rings'] for a in s['attributions'])),sites=[{k:s[k] for k in ('actual_print','psa_page','psa_local','r5_raw','r5_accepted','r5_margin')} for s in r['rings']])),flush=True)
print('R8I_SUMMARY '+json.dumps(summary),flush=True)
