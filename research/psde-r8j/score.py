"""R8j post-inference oracle evaluation; no test data enters fitting or reconstruction."""
import sys,json,math
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np,cv2
root=Path(__file__).parents[2]
def read(p):return json.load(open(p))
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
Q=imp('qualify',root/'research/psde-r8e/qualify.py');A=Q.A
pages=read(sys.argv[1]);out=Path(sys.argv[2])
arms=('control','replacement','hybrid','contextual')
recs={k:{p['family']:p for p in read(out/(k+'-reconstructed.json'))} for k in arms}
fresh={p['family']:p for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
rings=read(out/'ring-predictions.json')
selection=read(out/'selection.json')
rows=[];sites=[]
def projected_text(f,p):
 src=np.float32([[0,0],[1529,0],[1529,1979],[0,1979]])
 dst=np.float32([[q['x'],q['y']] for q in f['blank']['corners']])
 m=np.linalg.inv(np.asarray(p['matrix']).reshape(3,3))@cv2.getPerspectiveTransform(src,dst)
 printed=[]
 for a in f['printedText']:
  x0,y0,x1,y1=a['box'];xy=np.array([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],float)*2.5
  xy=np.c_[xy,np.ones(4)]@m.T;xy=xy[:,:2]/xy[:,2,None];lo,hi=xy.min(0),xy.max(0)
  printed.append(dict(text=a['text'],box=[*lo.tolist(),*hi.tolist()],center=((lo+hi)/2).tolist()))
 return printed
def intersects(a,b):return min(a[2],b[2])>max(a[0],b[0]) and min(a[3],b[3])>max(a[1],b[1])
def oracle(t,printed):
 x,y,r=t['x'],t['y'],t['radius'];region=[x-r,y-r,x+r,y+r]
 near=[a for a in printed if intersects(a['box'],region)]
 valid=[a for a in near if len(a['text'])==1 and math.hypot(a['center'][0]-x,a['center'][1]-y)<=.75*r]
 if len(valid)==len(near)==1:return valid[0]['text']
 if not near:return '_'
 return None
for p in pages:
 if p['split'] in ('train','train2','cal','cal2'):continue
 family=p['family'];new=family in fresh;invalid=set(fresh[family]['invalidPrint']) if new else set()
 if p.get('status')=='pose-failed':
  assert new,'Frozen pose regression'
  n=p['expected']['mc']+p['expected']['nr']
  rows.append(dict(family=family,split=p['split'],truth=n,pose_failed=True,arms={k:dict(matched=0,false=0,missed=n,exact_geometry=0) for k in ('native',*arms)},validation={},invalid=list(invalid)))
  continue
 truth=A.truth_groups(p)
 base=p['nativeGroups'];r4=p['r4Groups'];frags={i for g in r4 for i in g.get('fragmentIds',[])};native=[g for g in base if g['id'] not in frags]+r4
 groups={'native':native}
 for k in arms:
  r=recs[k][family];assert r['originalPreserved'] and not r['automaticAcceptance'];groups[k]=r['groups']
 row=dict(family=family,split=p['split'],truth=len(truth),arms={k:A.score(g,truth) for k,g in groups.items()},invalid=list(invalid))
 if p['split'] in ('qualification','r8j_fresh'):
  v={k:Q.detail(g,p) for k,g in groups.items()}
  for k,d in v.items():
   rec=d['records']
   d['qualified_valid']=sum(z.get('qualified',False) and z.get('truth_id') not in invalid for z in rec)
   d['invalid_mapped']=sum(z.get('truth_id') in invalid and z.get('symbols') in ('pass','wrong') for z in rec)
   d['invalid_unresolved']=sum(z.get('truth_id') in invalid and z.get('symbols')=='unresolved' for z in rec)
   d['valid_wrong_symbols']=sum(z.get('truth_id') not in invalid and z.get('symbols')=='wrong' for z in rec)
   d['fully_valid_page']=d['all_qualified'] and not invalid
  row['validation']=v
 row['proposals']={k:sum(a['status']=='proposed' for a in recs[k][family]['audit']) for k in arms}
 row['new_false_mapping']={k:sum(A.best_match(recs[k][family]['groups'][a['index']],truth) is None for a in recs[k][family]['audit'] if a['status']=='proposed') for k in arms}
 rows.append(row)
 if new:
  printed=projected_text(fresh[family],p)
  for t,r in zip(p['tokens'],rings[family]):
   label=oracle(t,printed)
   near=[g for g in p['glyphObservations'] if math.hypot(g[0]-t['x'],g[1]-t['y'])<=max(1.7,.7*t['radius']) and g[5]<1.7 and g[6]>.05]
   labels=set(g[4] for g in near);psa=next(iter(labels)) if len(labels)==1 else None
   sites.append(dict(family=family,matched_response=t['truthIndex'] is not None,actual=label,psa=psa,raw=r['raw'],accepted=r['label'],margin=r['margin']))
 print('R8J_PAGE '+json.dumps({k:v for k,v in row.items() if k!='validation'}),flush=True)
summary={}
for split in ('test','regression','holdout','novel','transfer','qualification','old_all','r8j_fresh'):
 q=[r for r in rows if r['split']==split or split=='old_all' and r['split']!='r8j_fresh']
 s=dict(pages=len(q),truth=sum(r['truth'] for r in q),pose_failures=sum(r.get('pose_failed',False) for r in q),arms={k:{z:sum(r['arms'][k][z] for r in q) for z in ('matched','false','missed','exact_geometry')} for k in ('native',*arms)},new_false_mapping={k:sum(r.get('new_false_mapping',{}).get(k,0) for r in q) for k in arms},proposals={k:sum(r.get('proposals',{}).get(k,0) for r in q) for k in arms})
 if split in ('qualification','r8j_fresh'):
  s['validation']={}
  for k in ('native',*arms):
   v=[r['validation'][k] for r in q if r.get('validation')];rec=[z for d in v for z in d['records'] if z['status']=='matched']
   s['validation'][k]=dict(qualified_valid=sum(d['qualified_valid'] for d in v),fully_valid_pages=sum(d['fully_valid_page'] for d in v),invalid_mapped=sum(d['invalid_mapped'] for d in v),invalid_unresolved=sum(d['invalid_unresolved'] for d in v),valid_wrong_symbols=sum(d['valid_wrong_symbols'] for d in v),symbols_pass=sum(z['symbols']=='pass' for z in rec),symbols_unresolved=sum(z['symbols']=='unresolved' for z in rec),geometry_pass=sum(z['geometry_pass'] for z in rec),frames_pass=sum(z['frame']=='pass' for z in rec),frames_wrong=sum(z['frame']=='wrong' for z in rec),frames_unresolved=sum(z['frame']=='unresolved' for z in rec),center_mean=float(np.mean([z['center_mean'] for z in rec])) if rec else None)
 summary[split]=s;print('R8J_SUMMARY '+split+' '+json.dumps(s),flush=True)
assert summary['old_all']['arms']['control']==dict(matched=333,false=18,missed=27,exact_geometry=329)
assert summary['qualification']['validation']['control']['qualified_valid']==83
def site_stats(a):
 q=[s for s in a if s['actual'] is not None and s['actual'] in '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_']
 return dict(total=len(a),scorable=len(q),unknown=len(a)-len(q),arms={k:dict(correct=sum(s[k]==s['actual'] for s in q),wrong=sum(s[k] is not None and s[k]!=s['actual'] for s in q),abstain=sum(s[k] is None for s in q)) for k in ('psa','raw','accepted')})
site_summary={k:site_stats(v) for k,v in [('all',sites),('matched_response',[s for s in sites if s['matched_response']]),('unmatched',[s for s in sites if not s['matched_response']]),('blank',[s for s in sites if s['actual']=='_']),('letter',[s for s in sites if s['actual'] in list('ABCDE')]),('digit',[s for s in sites if s['actual'] in list('0123456789')])]}
print('R8J_SITE '+json.dumps(site_summary),flush=True)
(out/'results.json').write_text(json.dumps(dict(summary=summary,rows=rows,site_summary=site_summary,sites=sites,calibration=selection['calibration']),indent=2))
