"""Generate R2 inference inputs from frozen images and prior R8 candidate evidence.
No fixture label or ground-truth geometry participates in cropping.
"""
import json,sys,math
from pathlib import Path
from PIL import Image
import numpy as np
folder=Path('tests/acceptance/m4/fixtures')
baseline=Path(sys.argv[1]);out=Path('mirage-r1-runtime');out.mkdir(exist_ok=True)
def read(p):return json.loads(Path(p).read_text())
fixtures=read(folder/'mirage-r4-layouts.json')
assert len(fixtures)==12
pages={p['family']:p for p in read(baseline/'product-pages.json')}
rows={p['family']:p for p in read(baseline/'product-evidence.json')}
assert set(pages)==set(rows)=={f['family'] for f in fixtures}
def clip(b):
    x,y,X,Y=b
    return [max(0,math.floor(x)),max(0,math.floor(y)),min(612,math.ceil(X)),min(792,math.ceil(Y))]
def guided(groups):
    # Candidate bounding geometry only: ignore candidate ID, symbol and truth.
    # Cluster MC rows by left edge; cluster NR headings by vertical band.
    clusters=[]
    for kind in (1,2):
        gs=[]
        for g in groups:
            if g['kind']!=kind or not g['points']:continue
            xs=[p[0] for p in g['points']];ys=[p[1] for p in g['points']]
            gs.append([min(xs),min(ys),max(xs),max(ys)])
        local=[]
        for x,y,X,Y in sorted(gs,key=lambda a:(a[0],a[1]) if kind==1 else (a[1],a[0])):
            k=0 if kind==1 else 1
            near=[a for a in local if abs(a[k]-(x,y)[k])< (26 if kind==1 else 32)]
            if near:
                a=min(near,key=lambda a:abs(a[k]-(x,y)[k]))
                a[:]=[min(a[0],x),min(a[1],y),max(a[2],X),max(a[3],Y)]
            else:local.append([x,y,X,Y])
        for x,y,X,Y in local:
            b=clip([x-42,y-27,X+15,Y+18] if kind==1 else [x-32,y-90,X+35,y+5])
            if b[2]-b[0]>10 and b[3]-b[1]>10:clusters.append((kind,b))
    return clusters
def rectified(im,m):
    # 2 pixels per page point. Source coordinates from existing estimated pose.
    M=np.array(m,dtype=float).reshape(3,3)@np.diag([.5,.5,1]);M/=M[2,2]
    return im.transform((1224,1584),Image.Transform.PERSPECTIVE,tuple(M.ravel()[:8]),Image.Resampling.BICUBIC,fillcolor=(255,255,255))
def save(im,b,name):
    im.crop(tuple(2*v for v in b)).save(out/name,quality=95)
manifest=[];truth=[]
for i,f in enumerate(fixtures):
    name=f['family'];source=Image.open(folder/f['blank']['file']).convert('RGB');p=pages[name];page=rectified(source,p['matrix'])
    entry={'family':name,'partition':'fresh','matrix':p['matrix'],'arms':[]}
    def add(arm,b,kind=None):
        file=f'r5-fresh-{i}-{len(entry["arms"])}.jpg';save(page,b,file);entry['arms'].append(dict(arm=arm,file=file,bounds=b,space='page',kind=kind))
    add('rectified-whole',[0,0,612,792])
    for kind,b in guided(rows[name]['reviewGroups']):
        if kind==1:add('geometry-guided',b,1)
    for gi,g in enumerate(rows[name]['reviewGroups']):
        if not g['points']:continue
        pts=g['points'];x,y=min(p[0] for p in pts),min(p[1] for p in pts);X=max(p[0] for p in pts);r=float(np.median([p[2] for p in pts]))
        if g['kind']==1:
            b=clip([x-36,y-max(7,r*2),x-r-1,y+max(7,r*2)])
            if b[2]-b[0]>4 and b[3]-b[1]>4:
                add('individual',b,1);entry['arms'][-1]['group']=gi
        else:
            for arm,b in [('nr-local',clip([x-16,y-90,X+16,y+2])),('nr-upper',clip([x-20,y-90,X+20,y-max(12,3*r)]))]:
                if b[2]-b[0]>10 and b[3]-b[1]>10:
                    add(arm,b,2);entry['arms'][-1]['group']=gi
    manifest.append(entry)
    truth.append(dict(family=name,partition='fresh'))
(out/'r2-inputs.json').write_text(json.dumps(read(out/'r2-inputs.json')+manifest))

print('MIRAGE_R4_INPUTS '+json.dumps({'forms':len(manifest),'crops':sum(len(p['arms']) for p in manifest)}))
