"""Fresh qualification of review-only identity policies. No inference on student photos."""
import json,re,sys,math,statistics
from collections import Counter,defaultdict
from pathlib import Path
root=Path(sys.argv[1]);r2=root;r8=Path(sys.argv[2])
def read(p):return json.loads(p.read_text())
pages={p['family']:p for p in read(r8/'product-pages.json')}
rows={p['family']:p for p in read(r8/'product-evidence.json')}
fixtures={f['family']:f for f in read(Path('tests/acceptance/m4/fixtures/mirage-r4-layouts.json'))}
mirage={};baseline={}
for f in root.rglob('mirage-r2-*.json'):
    q=read(f)
    if not isinstance(q,dict) or 'browser' not in q or 'rows' not in q:continue
    assert q['completed'] and not q['externalRequests']
    for p in q['rows']:mirage[q['browser'],p['family']]=p
for f in root.rglob('mirage-r3-baseline-*.json'):
    q=read(f);assert q['completed'] and not q['externalRequests']
    for p in q['rows']:baseline[q['browser'],p['family']]=p
assert len(mirage)==len(baseline)==24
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

def in_crop(g,a):
    x,y,X,Y=a['bounds'];l,t,r,b=bounds(g)
    return x<=l and y<=t and r<=X and b<=Y
def has_lock(g,locks):
    l,t,r,b=bounds(g)
    for lock in locks:
        q=lock.get('bounds',lock)
        if all(k in q for k in ('x','y','width','height')) and overlaps((l,t,r,b),(q['x'],q['y'],q['x']+q['width'],q['y']+q['height'])):return True
    return False
totals=defaultdict(Counter);timing=defaultdict(list);details=[]
for (browser,family),p in sorted(mirage.items()):
    row=rows[family];gs=[g for g in row['reviewGroups'] if g['points']];bp=baseline[browser,family]
    tv,_,_=associate(gs,tokens_baseline(bp),'talus');pv=psa_votes(gs,baseline['chromium',family]['psa']);existing=[a|b for a,b in zip(tv,pv)];base=dedup(existing,gs)
    # Scope metadata models a teacher's declared question counts, not oracle locations or IDs.
    expected=Counter(b['kind'] for b in fixtures[family]['components'] for i in b['items'])
    count=Counter('mc' if g['kind']==1 else 'nr' for g in gs)
    missing_nr=count['nr']!=expected['nr'] or any(g['kind']==2 and (len(v)!=1 or has_lock(g,row.get('locks',[]))) for g,v in zip(gs,base))
    selective=[a for a in p['arms'] if (a['arm']=='rectified-whole' and missing_nr) or (a['kind']==1 and any(g['kind']==1 and len(v)!=1 and in_crop(g,a) for g,v in zip(gs,base)))]
    nr_first=[a for a in p['arms'] if a['arm']=='rectified-whole' and expected['nr'] or a['kind']==1 and any(g['kind']==1 and len(v)!=1 and in_crop(g,a) for g,v in zip(gs,base))]
    policies={'baseline':[],'full-fusion':p['arms'],'selective':selective,'nr-first':nr_first}
    refs=defaultdict(list)
    for t in pages[family]['truth']:refs[t['item']].append([t['x'],t['y']])
    bad=set(pages[family]['invalidPrint']);matches=[]
    for g in gs:
        prefix='MC' if g['kind']==1 else 'NR'
        hits=sorted(((group_match(g['points'],v),k) for k,v in refs.items() if k.startswith(prefix)),reverse=True)
        matches.append(hits[0][1] if hits and hits[0][0]>=.8 and (len(hits)==1 or hits[1][0]<.8) else None)
    counts=Counter(m for m in matches if m);matches=[m if m and counts[m]==1 else None for m in matches]
    d={'family':family,'browser':browser,'policies':{}}
    for name,arms in policies.items():
        tokens=tokens_mirage({'arms':arms});mv,unassigned,ambiguous=associate(gs,tokens,'mirage')
        votes=dedup([a|b for a,b in zip(existing,mv)],gs)
        counts=Counter()
        for i,g in enumerate(gs):
            kind='mc' if g['kind']==1 else 'nr';m=matches[i];out=classify(votes[i],g,m,bad)
            totals[browser,name,kind][out]+=1;counts[out]+=1
            if has_lock(g,row.get('locks',[])) and len(votes[i])==1:totals[browser,name,kind]['locked-review-only']+=1
        for ident in refs:
            if ident not in bad and ident not in matches:totals[browser,name,'mc' if ident.startswith('MC') else 'nr']['no-matched-geometry']+=1
        # Unassociated NR text is a search hint only. It is not an answer grid.
        # Score hint identity against absent valid NR geometry, not acceptance.
        known=set(m for m in matches if m);nrHints=[t for t in tokens if t['kind']==2 and not any(candidate_fit(g,t,'mirage') is not None for g in gs)]
        for t in nrHints:
            ident='NR'+str(t['number'])
            # Check physical proximity to missing grid independently of text.
            if ident in refs and ident not in known and ident not in bad:
                pts=refs[ident];x=min(q[0] for q in pts);X=max(q[0] for q in pts);y=min(q[1] for q in pts);cx,cy=t['center']
                hit=abs(cx-(x+X)/2)<(X-x)*.6 and y-85<cy<y+5
            else:hit=False
            totals[browser,name,'nr']['localized-missing-grid-hint' if hit else 'unvalidated-or-decoy-hint']+=1
        ms=sum(a['ms'] for a in arms);timing[browser,name].append(ms)
        d['policies'][name]=dict(outcomes=counts,calls=len(arms),ms=ms,unassigned=unassigned,ambiguous=ambiguous,automaticAcceptance=False)
    details.append(d)
summary=[dict(browser=k[0],policy=k[1],kind=k[2],**v) for k,v in sorted(totals.items())]
perf=[dict(browser=k[0],policy=k[1],medianIncrementalMs=statistics.median(v),totalIncrementalMs=sum(v),pagesInvoked=sum(x>0 for x in v)) for k,v in sorted(timing.items())]
Path('mirage-r4a-summary.json').write_text(json.dumps(dict(summary=summary,performance=perf,details=details),indent=2))
print('MIRAGE_R4A_COUNTS '+json.dumps(summary));print('MIRAGE_R4A_PERFORMANCE '+json.dumps(perf))
