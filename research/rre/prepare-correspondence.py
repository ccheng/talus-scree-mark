"""RRE controlled independent-renderer comparison. Public synthetic fixtures only."""
import json, os, sys, re, csv, io, subprocess
from pathlib import Path
import cv2 as cv
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
FIX=ROOT/'tests/acceptance/m4/fixtures'
OUT=Path(sys.argv[1])
OUT.mkdir(parents=True,exist_ok=True)
cv.setNumThreads(1)
cv.setRNGSeed(173)
SCALE=2
W,H=612*SCALE,792*SCALE
NUMERICAL='--numerical' in sys.argv
oracle=json.loads((FIX/('numerical-oracle.json' if NUMERICAL else 'cer-oracle.json')).read_text())

def rectify(record):
    im=cv.imread(str(FIX/record['file']),cv.IMREAD_GRAYSCALE)
    if im is None: raise ValueError('fixture missing')
    pts=np.float32([[p['x'],p['y']] for p in record['corners']])
    matrix=cv.getPerspectiveTransform(pts,np.float32([[0,0],[W,0],[W,H],[0,H]]))
    return cv.warpPerspective(im,matrix,(W,H),flags=cv.INTER_LINEAR,borderValue=255)

groups=[]
for b in oracle['components']:
    for i in b['items']:
        sets=[i['choices']] if i['kind']=='mc' else [s['choices'] for s in i['slots']]
        for j,cs in enumerate(sets):
            groups.append({'id':i['id'] if i['kind']=='mc' else i['id']+'.'+str(j+1),'choices':[{'x':c['x']*SCALE,'y':c['y']*SCALE,'r':c['radius']*SCALE,'symbol':c['symbol']} for c in cs]})
ref=rectify(oracle['blank'])
mask=np.full(ref.shape,255,np.uint8)
for g in groups:
    for b in g['choices']:
        cv.circle(mask,(round(b['x']),round(b['y'])),round(b['r']+8),0,-1)
# Reference-only mask: no oracle-mark locations and no target answer content.
# Persistent text/line features carry alignment evidence.
def descriptors(im,name,mask=None):
    if name=='sift': d=cv.SIFT_create(nfeatures=2200,contrastThreshold=.012)
    elif name=='akaze': d=cv.AKAZE_create(threshold=.0005)
    else: d=cv.ORB_create(nfeatures=2400,fastThreshold=8)
    return d.detectAndCompute(im,mask)

def ocr_words(im):
    # Local executable, no external services. The runner has only generated fixtures.
    ok,encoded=cv.imencode('.png',im)
    if not ok:return []
    p=subprocess.run(['tesseract','stdin','stdout','--psm','11','tsv'],input=encoded.tobytes(),stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=30,check=True)
    rows=[]
    for r in csv.DictReader(io.StringIO(p.stdout.decode()),delimiter='\t'):
        key=re.sub(r'[^a-z0-9]','',r['text'].lower())
        if len(key)<3 or float(r['conf'])<45:continue
        x,y,w,h=map(int,(r['left'],r['top'],r['width'],r['height']))
        rows.append((key,x+w/2,y+h/2,w,h))
    return rows

def word_shapes(im):
    # Nonlinguistic descriptors of printed sequences. Group connected
    # glyphs horizontally, normalize each word-like image, compare visual
    # intensity/gradient signatures. No OCR transcription is required.
    bw=cv.threshold(im,0,255,cv.THRESH_BINARY_INV|cv.THRESH_OTSU)[1]
    n,_,stats,_=cv.connectedComponentsWithStats(bw,connectivity=8)
    clean=np.zeros_like(bw)
    for x,y,w,h,area in stats[1:]:
        if 5<=h<=48 and 2<=w<=45 and 8<=area<=1100:
            clean[y:y+h,x:x+w]|=bw[y:y+h,x:x+w]
    joined=cv.dilate(clean,np.ones((3,9),np.uint8))
    _,_,stats,_=cv.connectedComponentsWithStats(joined,connectivity=8)
    points=[];features=[]
    for x,y,w,h,area in stats[1:]:
        if not(22<=w<=440 and 8<=h<=55 and w/h>=1.2):continue
        patch=clean[y:y+h,x:x+w]
        if patch.size==0:continue
        small=cv.resize(patch,(48,12),interpolation=cv.INTER_AREA).astype(np.float32)/255
        gx=cv.Sobel(small,cv.CV_32F,1,0,ksize=1);gy=cv.Sobel(small,cv.CV_32F,0,1,ksize=1)
        descriptor=np.concatenate([small.ravel(),.4*gx.ravel(),.4*gy.ravel(),[min(10,w/h)*.08]]).astype(np.float32)
        descriptor/=max(1e-6,np.linalg.norm(descriptor))
        points.append((x+w/2,y+h/2));features.append(descriptor)
    return np.float32(points),np.float32(features)

def word_pairs(im,name):
    if name=='ocr':
        a=ocr_words(ref);b=ocr_words(im)
        left={t[0]:t for t in a if sum(s[0]==t[0] for s in a)==1}
        right={t[0]:t for t in b if sum(s[0]==t[0] for s in b)==1}
        pairs=[(t,right[k]) for k,t in left.items() if k in right]
        return np.float32([t[1:3] for t,q in pairs]),np.float32([q[1:3] for t,q in pairs])
    a,da=word_shapes(ref);b,db=word_shapes(im)
    if len(da)<2 or len(db)<2:return np.empty((0,2),np.float32),np.empty((0,2),np.float32)
    matcher=cv.BFMatcher(cv.NORM_L2)
    rev={m.queryIdx:m.trainIdx for pair in matcher.knnMatch(db,da,k=2) if len(pair)==2 for m,n in [pair] if m.distance<.87*n.distance}
    good=[m for pair in matcher.knnMatch(da,db,k=2) if len(pair)==2 for m,n in [pair] if m.distance<.87*n.distance and rev.get(m.trainIdx)==m.queryIdx]
    return np.float32([a[m.queryIdx] for m in good]),np.float32([b[m.trainIdx] for m in good])

def fit_points(src,dst,min_matches=9):
    if len(src)<min_matches:return None,{'matches':len(src),'reason':'insufficient correspondences'}
    # Hold out spatial cells, rather than correlated nearby keypoints.
    cells=np.floor(src/32).astype(int)
    hold=(cells[:,0]+2*cells[:,1])%3==0;fit_idx=~hold
    if fit_idx.sum()<6 or hold.sum()<2:return None,{'matches':len(src),'reason':'insufficient independent spatial cells'}
    m,inliers=cv.estimateAffine2D(src[fit_idx],dst[fit_idx],method=cv.RANSAC,ransacReprojThreshold=3,maxIters=4000,confidence=.995,refineIters=12)
    if m is None:return None,{'matches':len(src),'reason':'fit failed'}
    residual=np.linalg.norm(src[hold]@m[:,:2].T+m[:,2]-dst[hold],axis=1)
    coverage=np.ptp(src[fit_idx][inliers.ravel()>0],axis=0)/[W,H] if np.count_nonzero(inliers)>1 else [0,0]
    return m,{'matches':len(src),'fitInliers':int(np.count_nonzero(inliers)),'holdout':int(hold.sum()),'heldWithin3px':int((residual<=3).sum()),'medianHeldPx':float(np.median(residual)),'coverage':[float(x) for x in coverage],'affine':m.tolist()}

def fit(im,name):
    if name in ['ocr','word-shape']:
        return fit_points(*word_pairs(im,name),min_matches=6)
    k1,d1=descriptors(ref,name,mask);k2,d2=descriptors(im,name)
    if d1 is None or d2 is None:return None,{'matches':0,'reason':'no descriptors'}
    norm=cv.NORM_L2 if name=='sift' else cv.NORM_HAMMING
    matcher=cv.BFMatcher(norm)
    pairs=matcher.knnMatch(d1,d2,k=2)
    rev=matcher.knnMatch(d2,d1,k=2)
    reverse={a.queryIdx:a.trainIdx for pair in rev if len(pair)==2 for a,b in [pair] if a.distance<.82*b.distance}
    good=[a for pair in pairs if len(pair)==2 for a,b in [pair] if a.distance<.82*b.distance and reverse.get(a.trainIdx)==a.queryIdx]
    src=np.float32([k1[m.queryIdx].pt for m in good])
    dst=np.float32([k2[m.trainIdx].pt for m in good])
    return fit_points(src,dst)

def write(im,name):
    path=OUT/(name+'.gray')
    path.write_bytes(im.tobytes())
    return path.name

def slot_truth(answers):
    truth={}
    for g in groups:
        ident=g['id']
        if '.' in ident:
            item,col=ident.split('.');value=answers.get(item) or '';idx=int(col)-1;symbol=value[idx] if idx<len(value) else None
        else:symbol=answers.get(ident)
        truth[ident]=next((i for i,b in enumerate(g['choices']) if b['symbol']==symbol),None)
    return truth

truth={} if NUMERICAL else slot_truth(oracle['answers'])
records=[]
cases=[(r['name'],r) for r in oracle['cases']] if NUMERICAL else [(name,oracle[name]) for name in ['key','student','shiftedKey','shiftedStudent','dtrKey075','dtrStudent075','dtrKey10','dtrStudent10','dtrWrong075','dtrWrong10','r5PartialKey'] if name in oracle]
for name,record in cases:
    im=rectify(record);entry={'name':name,'wrongLayout':not record.get('valid',True) if NUMERICAL else 'Wrong' in name,'candidates':[]}
    if NUMERICAL and record.get('valid'):
        t=slot_truth(record['truth'])
        entry['truth']={k:{'state':'blank' if v is None else 'single','indices':[] if v is None else [v]} for k,v in t.items()}
        if name=='unsafe':
            g=next(g for g in groups if g['id']=='NR3.1')
            indices=[i for i,c in enumerate(g['choices']) if c['symbol'] in ['4','7']]
            entry['truth']['NR3.1']={'state':'multiple','indices':sorted(indices)}
            entry['truth']['NR4.1']={'state':'review','indices':[]}
    entry['candidates'].append({'name':'page-seed','file':write(im,name+'-seed')})
    for method in (['sift','word-shape','ocr'] if NUMERICAL else ['sift','akaze','orb','word-shape','ocr']):
        m,metrics=fit(im,method)
        candidate={'name':method,'correspondence':metrics}
        if m is not None:
            candidate['file']=write(cv.warpAffine(im,m,(W,H),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderValue=255),name+'-'+method)
        entry['candidates'].append(candidate)
    records.append(entry)
(OUT/'manifest.json').write_text(json.dumps({'width':W,'height':H,'reference':write(ref,'blank-reference'),'groups':groups,'truth':truth,'cases':records},indent=2))
print('Prepared independent-renderer rectified pairs and feature correspondence metrics:',len(records))
