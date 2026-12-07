import json,sys,re,statistics
from collections import Counter,defaultdict
from pathlib import Path
root=Path(sys.argv[1]);truth={p['family']:p for p in json.loads(next(root.rglob('mirage-r2-truth.json')).read_text())}
counts=defaultdict(Counter);details=[];seen=set()
for f in root.rglob('ocr-*.json'):
 q=json.loads(f.read_text());assert q['completed'] and not q['externalRequests']
 for p in q['rows']:
  k=(q['variant'],q['browser'],p['family']);assert k not in seen;seen.add(k)
  labels=truth[p['family']]['labels']
  for arm in ['rectified-whole','geometry-guided','rec-1','rec-6','hybrid']:
   crops=[a for a in p['arms'] if a['arm']==arm or arm=='hybrid' and (a['arm']=='rec-6' and a['kind']==1 or a['arm']=='rectified-whole')]
   votes=defaultdict(set);unmatched=0
   for a in crops:
    x,y,X,Y=a['bounds']
    for t in a['text']:
     m=re.fullmatch(r'\s*(?:(NR|Response|Numeric)\s*)?([1-9][0-9]{0,2})[.)]?\s*',t['string'],re.I)
     if not m:continue
     kind='nr' if m[1] else 'mc'
     if arm=='hybrid' and ((a['arm']=='rec-6' and kind!='mc') or (a['arm']=='rectified-whole' and kind!='nr')):continue
     u,v,U,V=t['bbox'];px=x+(u+U)/2000*(X-x);py=y+(v+V)/2000*(Y-y)
     eligible=[]
     for i,l in enumerate(labels):
      if l['kind']!=kind:continue
      dx=(px-l['anchor'][0])/l['tolerance'][0];dy=(py-l['anchor'][1])/l['tolerance'][1]
      if abs(dx)<=1 and abs(dy)<=1:eligible.append((dx*dx+dy*dy,i))
     eligible.sort()
     if not eligible or len(eligible)>1 and eligible[1][0]-eligible[0][0]<.15:unmatched+=1;continue
     votes[eligible[0][1]].add(int(m[2]))
   d=dict(variant=q['variant'],browser=q['browser'],family=p['family'],partition=p['partition'],arm=arm,ms=sum(a['ms'] for a in crops),unmatched=unmatched,labels=[])
   for i,l in enumerate(labels):
    v=votes[i];status='missing' if not v else 'conflict' if len(v)>1 else 'invalid-print-suggestion' if l['invalid'] else 'correct' if next(iter(v))==l['number'] else 'wrong'
    if not l['invalid'] or v:counts[q['variant'],q['browser'],p['partition'],arm,l['kind']][status]+=1
    d['labels'].append(dict(id=l['id'],kind=l['kind'],status=status,invalid=l['invalid']))
   details.append(d)
assert len(seen)==246,len(seen)
summary=[dict(variant=k[0],browser=k[1],partition=k[2],arm=k[3],kind=k[4],**v) for k,v in sorted(counts.items())]
perf=[dict(variant=v,browser=b,arm=a,medianMs=statistics.median(d['ms'] for d in details if (d['variant'],d['browser'],d['arm'])==(v,b,a))) for v,b,a in sorted({(d['variant'],d['browser'],d['arm']) for d in details})]
Path('rapidocr-summary.json').write_text(json.dumps(dict(summary=summary,performance=perf,details=details)))
print('OCR_COUNTS '+json.dumps(summary));print('OCR_PERFORMANCE '+json.dumps(perf))
