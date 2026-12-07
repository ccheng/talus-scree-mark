"""Frozen R2 scoring. Labels are never available to browser inference.
An OCR observation can vote for only one spatial anchor. Deduplicate tile votes;
conflicting numbers are abstentions, not silently resolved by the answer key.
"""
import json,sys,re,statistics
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
truth={p['family']:p for p in json.loads(Path(sys.argv[1]).read_text())}
files=list(Path(sys.argv[2]).rglob('mirage-r2-*.json'))
totals=defaultdict(Counter);details=[];seen=set()
for f in files:
    run=json.loads(f.read_text())
    if 'rows' not in run:continue
    assert run.get('completed') and not run['externalRequests'],f
    for p in run['rows']:
        key=(run['browser'],p['family']);assert key not in seen;seen.add(key)
        labels=truth[p['family']]['labels'];assert p['partition']==truth[p['family']]['partition']
        inverse=np.linalg.inv(np.array(p['matrix']).reshape(3,3))
        for arm in ('source-whole','rectified-whole','fixed-tile','geometry-guided'):
            crops=[a for a in p['arms'] if a['arm']==arm];votes=defaultdict(set);unmatched=0;nonlabel=0
            for a in crops:
                x,y,X,Y=a['bounds']
                for t in a['text']:
                    m=re.fullmatch(r'\s*(?:(NR|Response|Numeric)\s*)?(\d{1,3})[.)]?\s*',t['string'],re.I)
                    if not m:nonlabel+=1;continue
                    u,v,U,V=t['bbox'];px=x+(u+U)/2000*(X-x);py=y+(v+V)/2000*(Y-y)
                    if a['space']=='source':
                        q=inverse@np.array([px,py,1]);px,py=q[0]/q[2],q[1]/q[2]
                    # No comparison to expected identity until after spatial assignment.
                    eligible=[]
                    for i,l in enumerate(labels):
                        if l['kind']!=('nr' if m[1] else 'mc'):continue
                        dx=(px-l['anchor'][0])/l['tolerance'][0];dy=(py-l['anchor'][1])/l['tolerance'][1]
                        if abs(dx)<=1 and abs(dy)<=1:eligible.append((dx*dx+dy*dy,i))
                    if not eligible:unmatched+=1;continue
                    eligible.sort()
                    if len(eligible)>1 and eligible[1][0]-eligible[0][0]<.15:unmatched+=1;continue
                    votes[eligible[0][1]].add(int(m[2]))
            d={'browser':run['browser'],'family':p['family'],'partition':p['partition'],'arm':arm,'crops':len(crops),'ms':sum(a['ms'] for a in crops),'heapBytes':max([a['heapBytes'] for a in crops],default=0),'unmatchedNumericObservations':unmatched,'nonlabelObservations':nonlabel,'labels':[]}
            for i,l in enumerate(labels):
                v=votes[i];status='missing' if not v else 'conflict' if len(v)>1 else 'correct' if next(iter(v))==l['number'] else 'wrong'
                d['labels'].append(dict(id=l['id'],kind=l['kind'],status=status,votes=sorted(v),invalidPrint=l['invalid']))
                k=(run['browser'],p['partition'],arm,l['kind']);totals[k][status]+=1
            details.append(d)
assert len(seen)==82,len(seen)
summary=[dict(browser=k[0],partition=k[1],arm=k[2],kind=k[3],**v) for k,v in sorted(totals.items())]
Path('mirage-r2-summary.json').write_text(json.dumps({'pagesPerBrowser':41,'counts':summary,'details':details},indent=2))
print('MIRAGE_R2_SUMMARY '+json.dumps(summary))
