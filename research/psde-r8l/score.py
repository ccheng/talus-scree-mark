"""R8l paired scoring. Oracle enters only after reconstruction."""
import sys,json
from pathlib import Path
from collections import Counter
from importlib.util import spec_from_file_location,module_from_spec
import numpy as np
root=Path(__file__).parents[2]
def enc(x):
 if isinstance(x,np.generic):return x.item()
 raise TypeError(type(x).__name__)
def read(p):return json.load(open(p))
def imp(name,path):
 s=spec_from_file_location(name,path);m=module_from_spec(s);s.loader.exec_module(m);return m
Q=imp('qualify',root/'research/psde-r8e/qualify.py');A=Q.A
P=imp('plan',root/'research/psde-r8g/plan.py')
pages=read(sys.argv[1]);out=Path(sys.argv[2])
recs={k:{p['family']:p for p in read(out/(k+'-reconstructed.json'))} for k in ('control','geometry','corroborated','residual')}
fresh={p['family']:p for p in read(root/'tests/acceptance/m4/fixtures/r8j-layouts.json')}
rows=[]
arms=('native','r8g','r8k_geometry','r8k_corroborated','r8l_refit','r8l_withheld')
def metrics(groups,p,invalid,frames):
 truth=A.truth_groups(p);d=Q.detail(groups,p);rec=d['records']
 assert len(rec)==len(groups)
 result={}
 for label,k in [('all',None),('mc',1),('nr',2)]:
  t=[x for x in truth if k is None or x[0]==k]
  pairs=[(g,z) for g,z in zip(groups,rec) if k is None or g['kind']==k]
  valid=[z for g,z in pairs if z['status']=='matched' and z['truth_id'] not in invalid]
  n=len(t)-len({(x['kind'],x['item']) for x in p['truth'] if (k is None or x['kind']==k) and x['item'] in invalid})
  v=dict(truth=len(t),valid_truth=n,**A.score([g for g,z in pairs],t),valid_geometry_pass=sum(z['geometry_pass'] for z in valid),valid_mapped_geometry=sum(z['geometry_pass'] and z['symbols']=='pass' for z in valid),valid_symbols_pass=sum(z['symbols']=='pass' for z in valid),valid_symbols_wrong=sum(z['symbols']=='wrong' for z in valid),valid_symbols_unresolved=sum(z['symbols']=='unresolved' for z in valid),false_mapped=sum(z['status']=='false-or-duplicate' and P.mapping_contract(g) for g,z in pairs),invalid_mapped=sum(z.get('truth_id') in invalid and z.get('symbols') in ('pass','wrong') for g,z in pairs),center_sum=sum(z['center_mean'] for z in valid),radius_sum=sum(z['radius_mae'] for z in valid),center_count=len(valid))
  if frames:
   v.update(qualified_valid=sum(z.get('qualified',False) for z in valid),frames_pass=sum(z['frame']=='pass' for z in valid),frames_wrong=sum(z['frame']=='wrong' for z in valid),frames_unresolved=sum(z['frame']=='unresolved' for z in valid))
  result[label]=v
 return result,rec
for p in pages:
 if p['split'] in ('train','train2','cal','cal2'):continue
 assert p.get('status')!='pose-failed'
 f=p['family'];invalid=set(fresh.get(f,{}).get('invalidPrint',[]));frames=p['split'] in ('qualification','r8j_fresh')
 base=p['nativeGroups'];r4=p['r4Groups'];frags={i for g in r4 for i in g.get('fragmentIds',[])}
 r=recs['residual'][f];old=recs['geometry'][f]
 assert r['originalPreserved'] and not r['automaticAcceptance'] and r['locks']==old['locks']
 assert len(r['groups'])==len(old['groups'])==len(r['reviews'])==len(r['audit'])
 assert r['retained']==[g for i,g in enumerate(r['groups']) if i not in r['withheld']]
 groups=dict(native=[g for g in base if g['id'] not in frags]+r4,r8g=recs['control'][f]['groups'],r8k_geometry=old['groups'],r8k_corroborated=recs['corroborated'][f]['groups'],r8l_refit=r['groups'],r8l_withheld=r['retained'])
 scores={};records={}
 for k,g in groups.items():scores[k],records[k]=metrics(g,p,invalid,frames)
 rev=Counter();lock=Counter();withheld=Counter();changes=Counter();reasons=Counter();frame_reasons=Counter();changed=[]
 for i,(a,b,z,prior,after,review) in enumerate(zip(old['groups'],r['groups'],r['audit'],records['r8k_geometry'],records['r8l_refit'],r['reviews'])):
  assert i==z['index']==review['index']
  kind='mc' if b['kind']==1 else 'nr'
  status='invalid' if after.get('truth_id') in invalid else 'true' if after['status']=='matched' else 'false'
  mapped=P.mapping_contract(b);oldmapped=P.mapping_contract(a)
  cls=status+'-'+('mapped' if mapped else 'unmapped')
  rev[(kind,review['state'],cls)]+=1;reasons[(kind,review['reason'])]+=1
  if review['locked']:
   assert a==b
   lock[(kind,review['state'],cls)]+=1
  if i in r['withheld']:
   assert mapped and not review['locked'] and review['state']=='challenge'
   withheld[(kind,cls)]+=1
  changes[(kind,z['status'])]+=1
  if z.get('frame') and z['frame']!='not-required':frame_reasons[(kind,z['frame'])]+=1
  if a!=b:
   changed.append(dict(index=i,kind=kind,status=z['status'],frame=z.get('frame'),changedSites=z.get('changedSites',0),before_status=prior['status'],after_status=after['status'],before_geometry=prior.get('geometry_pass'),after_geometry=after.get('geometry_pass'),before_qualified=prior.get('qualified'),after_qualified=after.get('qualified'),before_center=prior.get('center_mean'),after_center=after.get('center_mean'),before_radius=prior.get('radius_mae'),after_radius=after.get('radius_mae')))
   if mapped and status=='false' and (prior['status']=='matched' or not oldmapped):changes[(kind,'new-false-mapped')]+=1
   if prior.get('geometry_pass') and not after.get('geometry_pass'):changes[(kind,'geometry-regression')]+=1
   if frames and prior.get('qualified') and not after.get('qualified'):changes[(kind,'qualification-regression')]+=1
 def flat(c):return {'/'.join(k):v for k,v in sorted(c.items())}
 row=dict(family=f,split=p['split'],scores=scores,review=flat(rev),locks=flat(lock),withheld=flat(withheld),changes=flat(changes),review_reasons=flat(reasons),frame_reasons=flat(frame_reasons),changed=changed,ms=sum(z['ms'] for z in r['audit']))
 rows.append(row)
 print('R8L_PAGE '+json.dumps({k:v for k,v in row.items() if k!='changed'},default=enc),flush=True)
assert len(rows)==41
summary={}
for split in ('test','regression','holdout','novel','transfer','qualification','r8j_fresh','all','qualification_combined'):
 q=[r for r in rows if split=='all' or r['split']==split or split=='qualification_combined' and r['split'] in ('qualification','r8j_fresh')]
 s=dict(pages=len(q),arms={},ms=sum(r['ms'] for r in q))
 for arm in arms:
  s['arms'][arm]={}
  for kind in ('all','mc','nr'):
   vals=[r['scores'][arm][kind] for r in q];keys=set.intersection(*(set(x) for x in vals));v={k:sum(x[k] for x in vals) for k in sorted(keys) if k not in ('center_sum','radius_sum','center_count')}
   count=sum(x['center_count'] for x in vals)
   v['center_mean']=sum(x['center_sum'] for x in vals)/count if count else None
   v['radius_mean']=sum(x['radius_sum'] for x in vals)/count if count else None
   s['arms'][arm][kind]=v
 for key in ('review','locks','withheld','changes','review_reasons','frame_reasons'):
  c=Counter()
  for r in q:c.update(r[key])
  s[key]=dict(c)
 summary[split]=s
 print('R8L_SUMMARY '+split+' '+json.dumps(s,default=enc),flush=True)
all_=summary['all']['arms'];qual=summary['qualification_combined']['arms']
assert all_['r8g']['all']['valid_mapped_geometry']==362
assert all_['r8k_geometry']['all']['valid_mapped_geometry']==387
assert all_['r8k_corroborated']['all']['valid_mapped_geometry']==380
assert qual['r8k_geometry']['all']['qualified_valid']==150
assert qual['r8k_corroborated']['all']['qualified_valid']==146
(out/'r8l-results.json').write_text(json.dumps(dict(rows=rows,summary=summary),default=enc,indent=2))
