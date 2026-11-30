"""RRE controlled independent-renderer comparison. Public synthetic fixtures only."""
import json, os, sys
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
oracle=json.loads((FIX/'cer-oracle.json').read_text())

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

def fit(im,name):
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
    if len(src)<9:return None,{'matches':len(src),'reason':'insufficient correspondences'}
    # deterministic separated fit and validation. Never feed held-out matches to fit.
    fit_idx=np.arange(len(src))%3!=0;hold=~fit_idx
    m,inliers=cv.estimateAffine2D(src[fit_idx],dst[fit_idx],method=cv.RANSAC,ransacReprojThreshold=3,maxIters=4000,confidence=.995,refineIters=12)
    if m is None:return None,{'matches':len(src),'reason':'fit failed'}
    residual=np.linalg.norm(src[hold]@m[:,:2].T+m[:,2]-dst[hold],axis=1)
    coverage=np.ptp(src[fit_idx][inliers.ravel()>0],axis=0)/[W,H] if np.count_nonzero(inliers)>1 else [0,0]
    metrics={'matches':len(src),'fitInliers':int(np.count_nonzero(inliers)),'holdout':int(hold.sum()),'heldWithin3px':int((residual<=3).sum()),'medianHeldPx':float(np.median(residual)),'coverage':[float(x) for x in coverage],'affine':m.tolist()}
    return m,metrics

def write(im,name):
    path=OUT/(name+'.gray')
    path.write_bytes(im.tobytes())
    return path.name

truth={}
for g in groups:
    ident=g['id']
    if '.' in ident:
        item,col=ident.split('.');s=oracle['answers'][item];idx=int(col)-1;symbol=s[idx] if idx<len(s) else None
    else:symbol=oracle['answers'][ident]
    truth[ident]=next((i for i,b in enumerate(g['choices']) if b['symbol']==symbol),None)

records=[]
for name in ['key','student','shiftedKey','shiftedStudent','dtrKey075','dtrStudent075','dtrKey10','dtrStudent10','dtrWrong075','dtrWrong10','r5PartialKey']:
    if name not in oracle:continue
    im=rectify(oracle[name]);entry={'name':name,'wrongLayout':'Wrong' in name,'candidates':[]}
    entry['candidates'].append({'name':'page-seed','file':write(im,name+'-seed')})
    for method in ['sift','akaze','orb']:
        m,metrics=fit(im,method)
        candidate={'name':method,'correspondence':metrics}
        if m is not None:
            candidate['file']=write(cv.warpAffine(im,m,(W,H),flags=cv.INTER_LINEAR|cv.WARP_INVERSE_MAP,borderValue=255),name+'-'+method)
        entry['candidates'].append(candidate)
    records.append(entry)
(OUT/'manifest.json').write_text(json.dumps({'width':W,'height':H,'reference':write(ref,'blank-reference'),'groups':groups,'truth':truth,'cases':records},indent=2))
print('Prepared independent-renderer rectified pairs and feature correspondence metrics:',len(records))
