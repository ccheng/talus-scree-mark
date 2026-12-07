"""R3 candidate-level evaluation, not integration. Identity decisions use only runtime candidates and OCR/PSA evidence.
Truth is consulted only after decisions, to classify physically matched groups and their proposed IDs.
"""
import json,re,sys,math,statistics
from collections import Counter,defaultdict
from pathlib import Path
root=Path(sys.argv[1]);r2=Path(sys.argv[2]);base=Path(sys.argv[3])
def read(p):return json.loads(p.read_text())
pages={p['family']:p for p in read(base/'product-pages.json')}
rows={p['family']:p for p in read(base/'product-evidence.json')}
truth={p['family']:p for p in read(next(r2.rglob('mirage-r2-truth.json')))}
mirage={};baseline={}
for f in r2.rglob('mirage-r2-*.json'):
    q=read(f)
    if 'browser' not in q or 'rows' not in q:continue
    assert q['completed']
    for p in q['rows']:
        k=(q['browser'],p['family']);assert k not in mirage;mirage[k]=p
for f in root.rglob('mirage-r3-baseline-*.json'):
    q=read(f);assert q['completed']
    for p in q['rows']:baseline[q['browser'],p['family']]=p
assert len(mirage)==len(baseline)==82
def center(b):return (b['x']+b['width']/2,b['y']+b['height']/2)
def bounds(g):
    xs=[p[0] for p in g['points']];ys=[p[1] for p in g['points']]
    return min(xs),min(ys),max(xs),max(ys)
def distance(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def overlaps(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def group_match(a,b,tolerance=3):
    if not a or not b:return 0
    # symmetric coverage; no reuse of a point within a direction
    edges=sorted((distance(p,q),i,j) for i,p in enumerate(a) for j,q in enumerate(b) if distance(p,q)<=tolerance)
    iused=set();jused=set()
    for _,i,j in edges:
        if i not in iused and j not in jused:iused.add(i);jused.add(j)
    return min(len(iused)/len(a),len(jused)/len(b))
def candidate_fit(g,t,engine):
    x,y,X,Y=bounds(g);cx,cy=t['center'];pts=g['points'];r=statistics.median([p[2] for p in pts])
    if g['kind']==1 and t['kind']==1:
        first=min(pts,key=lambda p:p[0]);other=sorted(pts,key=lambda p:p[0]);pitch=distance(other[0],other[1]) if len(other)>1 else 12
        if first[0]-max(36,2.8*pitch)<cx<first[0]-r and abs(cy-first[1])<max(3,1.5*r):
            return (abs(cy-first[1])/max(3,1.5*r))**2+.2*((cx-first[0]+20)/max(36,2.8*pitch))**2
    if g['kind']==2 and t['kind']==2:
        # Original Talus NR rule on candidate bounds (ring extent); same spatial
        # gate for Mirage, no renderer-specific anchor or truth at decision time.
        left=x-r;right=X+r;top=y-r;bottom=Y+r
        if abs(cx-(left+right)/2)<=(right-left)*.42 and top-58<=cy<=top+min(36,(bottom-top)*.28):
            return ((cx-(left+right)/2)/max(1,(right-left)*.42))**2+.2*((cy-top+30)/58)**2
    return None
def tokens_baseline(p):
    out=[]
    for t in p['tokens']:
        m=re.fullmatch(r'(number|nr):([1-9][0-9]{0,3})',t['key'])
        if m:out.append({'kind':1 if m[1]=='number' else 2,'number':int(m[2]),'center':center(t['bounds']),'score':t['confidence']/100})
    return out
def tokens_mirage(p):
    out=[]
    for a in p['arms']:
        if a['arm'] not in ('geometry-guided','rectified-whole'):continue
        x,y,X,Y=a['bounds']
        for t in a['text']:
            m=re.fullmatch(r'\s*(?:(NR|Response|Numeric)\s*)?([1-9][0-9]{0,2})[.)]?\s*',t['string'],re.I)
            if not m:continue
            k=2 if m[1] else 1
            if (k==1 and (a['arm']!='geometry-guided' or a['kind']!=1)) or (k==2 and a['arm']!='rectified-whole'):continue
            u,v,U,V=t['bbox'];out.append({'kind':k,'number':int(m[2]),'center':(x+(u+U)/2000*(X-x),y+(v+V)/2000*(Y-y)),'score':t.get('score')})
    return out
def associate(gs,tokens,engine):
    votes=[set() for _ in gs];unmatched=0;ambiguous=0
    for t in tokens:
        hits=sorted((v,i) for i,g in enumerate(gs) if (v:=candidate_fit(g,t,engine)) is not None)
        if not hits:unmatched+=1;continue
        # No identity-based selection, competing physical associations abstain.
        if len(hits)>1:ambiguous+=1;continue
        votes[hits[0][1]].add(t['number'])
    return votes,unmatched,ambiguous
def psa_votes(gs,psa):
    out=[set() for _ in gs]
    for r in psa:
        if r['decision']!='confirmed' or r['arbitration'] or not isinstance(r['number'],int) or r['number']<1:continue
        hits=[i for i,g in enumerate(gs) if g['kind']==1 and group_match(g['points'],r['points'])>=.8]
        if len(hits)==1:out[hits[0]].add(r['number'])
    return out
def dedup(votes,gs):
    # A number repeated within a question type is never a unique suggestion.
    cnt=Counter((g['kind'],next(iter(v))) for g,v in zip(gs,votes) if len(v)==1)
    return [v if len(v)!=1 or cnt[g['kind'],next(iter(v))]==1 else set() for g,v in zip(gs,votes)]
def classify(v,g,match,bad):
    if not v:return 'missing'
    if len(v)>1:return 'conflict'
    if match is None:return 'outside-or-unmatched-suggestion'
    if match in bad:return 'invalid-print-suggestion'
    return 'correct' if next(iter(v))==int(match[2:]) else 'wrong'
totals=defaultdict(Counter);paired=defaultdict(Counter);details=[]
for (browser,family),p in sorted(mirage.items()):
    row=rows[family];gs=[g for g in row['reviewGroups'] if g['points']];bp=baseline[browser,family];part=truth[family]['partition']
    tv,tu,ta=associate(gs,tokens_baseline(bp),'talus')
    mv,mu,ma=associate(gs,tokens_mirage(p),'mirage')
    pv=psa_votes(gs,baseline['chromium',family]['psa'])
    # Keep source disagreement visible. This is retrospective union accounting,
    # not an accepted production fusion policy.
    bv=[a|b for a,b in zip(tv,pv)]
    arms={'document-ocr':dedup(tv,gs),'psa-confirmed':dedup(pv,gs),'existing-evidence':dedup(bv,gs),'mirage':dedup(mv,gs),'agreement-or-single-source':dedup([a|b for a,b in zip(bv,mv)],gs)}
    # Physical reference matching strictly after proposal generation.
    refs=defaultdict(list)
    for t in pages[family]['truth']:refs[t['item']].append([t['x'],t['y']])
    bad=set(pages[family]['invalidPrint']);matches=[]
    for g in gs:
        prefix='MC' if g['kind']==1 else 'NR'
        hits=sorted(((group_match(g['points'],v),k) for k,v in refs.items() if k.startswith(prefix)),reverse=True)
        matches.append(hits[0][1] if hits and hits[0][0]>=.8 and (len(hits)==1 or hits[1][0]<.8) else None)
    counts=Counter(m for m in matches if m)
    matches=[m if m and counts[m]==1 else None for m in matches]
    d={'browser':browser,'family':family,'partition':part,'baselineOcrMs':bp['ms'],'baselineDiagnostics':bp['diagnostics'],'mirageMs':sum(a['ms'] for a in p['arms'] if a['arm']=='rectified-whole' or (a['arm']=='geometry-guided' and a['kind']==1)),'mirageCrops':sum(a['arm']=='rectified-whole' or (a['arm']=='geometry-guided' and a['kind']==1) for a in p['arms']),'unassigned':{'baseline':tu,'mirage':mu,'baselineAmbiguous':ta,'mirageAmbiguous':ma},'groups':[]}
    for i,g in enumerate(gs):
        kind='mc' if g['kind']==1 else 'nr';m=matches[i];lock=any(overlaps(bounds(g),(l['x'],l['y'],l['x']+l['width'],l['y']+l['height'])) for l in row.get('locks',[]) if all(k in l for k in ('x','y','width','height')))
        result={a:classify(v[i],g,m,bad) for a,v in arms.items()}
        for a,s in result.items():totals[browser,part,kind,a][s]+=1
        if m and m not in bad:
            b=result['existing-evidence'];z=result['mirage'];k=paired[browser,part,kind]
            k['matched-valid']+=1
            if b=='correct' and z=='correct':k['both-correct']+=1
            if b!='correct' and z=='correct':k['mirage-only-correct']+=1
            if b=='correct' and z!='correct':k['existing-only-correct']+=1
            if b!='correct' and z!='correct':k['neither-correct']+=1
            if lock and z=='correct':k['locked-label-correct-not-unlocked']+=1
        d['groups'].append({'index':i,'kind':kind,'candidateId':g.get('id'),'truth':m,'locked':lock,'outcomes':result,'votes':{a:sorted(v[i]) for a,v in arms.items()}})
    for ident in refs:
        if ident not in bad and ident not in matches:
            kind='mc' if ident.startswith('MC') else 'nr'
            for a in arms:totals[browser,part,kind,a]['no-matched-geometry']+=1
    details.append(d)
summary=[dict(browser=k[0],partition=k[1],kind=k[2],arm=k[3],**v) for k,v in sorted(totals.items())]
pairs=[dict(browser=k[0],partition=k[1],kind=k[2],**v) for k,v in sorted(paired.items())]
perf=[dict(browser=b,medianBaselineMs=statistics.median(d['baselineOcrMs'] for d in details if d['browser']==b),medianMirageMs=statistics.median(d['mirageMs'] for d in details if d['browser']==b),medianMirageCrops=statistics.median(d['mirageCrops'] for d in details if d['browser']==b)) for b in ('chromium','webkit')]
Path('mirage-r3-summary.json').write_text(json.dumps(dict(summary=summary,paired=pairs,performance=perf,details=details),indent=2))
print('MIRAGE_R3_COUNTS '+json.dumps(summary));print('MIRAGE_R3_PAIRED '+json.dumps(pairs));print('MIRAGE_R3_PERFORMANCE '+json.dumps(perf))
