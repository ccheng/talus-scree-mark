import json, numpy as np, joblib
from collections import Counter
from pathlib import Path
from benchmark8 import features, summary
root=Path(__file__).parent
data=json.loads((root/'evaluation-private.json').read_text())
pred=json.loads((root/'control-predictions.json').read_text())
for name in ['scores','skip']:
 m,model,t=joblib.load(root/(name+'.joblib'))
 for d in data:
  f=np.array([features(1-np.array(a)/255.) for a in d['pixels']]); n=len(f); target=d['target']
  s,_,k=summary((f,None,d['source'],d['condition'],target,n),m.predict_proba(f),name=='skip')
  p=model.predict_proba([s])[0]; c=model.classes_[p.argmax()]
  kind='hold' if p.max()<t or c==3 else ['blank','mark','multiple'][c]
  pred.append(dict(reader='HSF-'+name,mode='pooled',n=n,source=d['source'],t=d['condition'],target=target,star=d['symbols'].index(0) if 0 in d['symbols'] else -1,p=dict(kind=kind,target=int(k))))
def classify(r):
 p=r['p']; t=r['t']; n=r['n']; k=r['target']
 if p['kind']=='hold':return 'hold'
 if p['kind']=='blank':return 'correct' if t==0 else 'unsafe'
 if p['kind']=='mark':return 'correct' if t in [1,2] and p['target']==k else 'unsafe'
 if p['kind']=='multiple':
  return 'multiple' if t==5 else 'unsafe'
def applicable(r):
 return r['t']==0 or (r['star']!=r['target'] and (r['t']!=5 or r['star']!=(r['target']+1)%r['n']))
def counts(rows):
 return dict(Counter(classify(r) for r in rows))
def section(n,mode,filtered):
 rows=[r for r in pred if r['n']==n and r['mode']==mode and (not filtered or applicable(r))]
 return {a:{'total':counts([r for r in rows if r['reader']==a]),'by_condition':{t:counts([r for r in rows if r['reader']==a and r['t']==t]) for t in range(8)}} for a in sorted(set(r['reader'] for r in rows))}
report={f'{n}/{mode}/{filtered}':section(n,mode,filtered) for n in [5,10,27] for mode in ['pooled','source-cohort'] for filtered in [False,True]}
(root/'aggregate.json').write_text(json.dumps(report,indent=2))
for k,v in report.items():
 print(k,{a:b['total'] for a,b in v.items()})
for k in ['27/pooled/True','27/source-cohort/True']:
 print(k,json.dumps(report[k],indent=2))
