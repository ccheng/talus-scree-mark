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
fixtures=[*read(folder/'r8-layouts.json'),*[dict(f,split='regression') for f in read(folder/'cp27b-registration-manifests.json') if f['family'] in ('fresh-1','fresh-2','fresh-3')],*[f for k in ('r8b','r8c','r8d','r8e','r8j') for f in read(folder/(k+'-layouts.json'))]]
fixtures=[f for f in fixtures if f['split'] not in ('train','train2','cal','cal2')]
assert len(fixtures)==41 and len({f['family'] for f in fixtures})==41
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
    name=f['family'];source=Image.open(folder/f['blank']['file']).convert('RGB')
    p=pages[name];mat=np.array(p['matrix']).reshape(3,3)
    page=rectified(source,p['matrix'])
    part='heldout' if name.startswith(('r8e-','r8j-')) else 'development'
    entry={'family':name,'partition':part,'matrix':p['matrix'],'arms':[]}
    def add(arm,im,b,space='page',kind=None):
        filename=f'photo-{i}-{len(entry["arms"])}.jpg'
        if space=='source':im.save(out/filename,quality=95)
        else:save(im,b,filename)
        entry['arms'].append(dict(arm=arm,file=filename,bounds=b,space=space,kind=kind))
    add('source-whole',source,[0,0,source.width,source.height],'source')
    add('rectified-whole',page,[0,0,612,792])
    for x,X in ((0,345),(267,612)):
        for y,Y in ((0,450),(342,792)):add('fixed-tile',page,[x,y,X,Y])
    for kind,b in guided(rows[name]['reviewGroups']):add('geometry-guided',page,b,kind=kind)
    # Individual recognition-only windows derived solely from measured groups.
    for gi,g in enumerate(rows[name]['reviewGroups']):
        if not g['points']:continue
        pts=g['points'];x,y=min(p[0] for p in pts),min(p[1] for p in pts);X,Y=max(p[0] for p in pts),max(p[1] for p in pts);r=float(np.median([p[2] for p in pts]))
        if g['kind']==1:
            b=clip([x-36,y-max(7,r*2),x-r-1,y+max(7,r*2)])
        else:
            b=clip([x-10,y-76,X+10,y-max(9,r*2)])
        if b[2]-b[0]>4 and b[3]-b[1]>4:
            add('individual',page,b,kind=g['kind'])
            entry['arms'][-1]['group']=gi
    # Targeted NR detection: individual heading plus writing-box top;
    # separate crop above the first digit row, independently of its identity.
    for gi,g in enumerate(rows[name]['reviewGroups']):
        if g['kind']!=2 or not g['points']:continue
        pts=g['points'];x,y=min(p[0] for p in pts),min(p[1] for p in pts);X=max(p[0] for p in pts);r=float(np.median([p[2] for p in pts]))
        for arm,b in [('nr-local',clip([x-16,y-90,X+16,y+2])),('nr-upper',clip([x-20,y-90,X+20,y-max(12,3*r)]))]:
            if b[2]-b[0]>10 and b[3]-b[1]>10:
                add(arm,page,b,kind=2);entry['arms'][-1]['group']=gi
    manifest.append(entry)
    # Only after all inference crops are frozen, build separate scoring anchors
    # from renderer conventions and exact-to-estimated coordinate transforms.
    cs=f['blank']['corners'];src=np.array([[0,0],[612,0],[612,792],[0,792]],float)
    dst=np.array([[c['x'],c['y']] for c in cs]);A=[];B=[]
    for (x,y),(u,v) in zip(src,dst):
        A.extend([[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]);B.extend([u,v])
    exact=np.r_[np.linalg.solve(A,B),1].reshape(3,3);map_=np.linalg.inv(mat)@exact
    def project(x,y):
        q=map_@np.array([x,y,1]);return [float(q[0]/q[2]),float(q[1]/q[2])]
    labels=[]
    for block in f['components']:
        for item in block['items']:
            ident=item['id'];kind=block['kind'];num=int(ident[2:])
            if kind=='mc':
                c=item['choices'][0];x=c['x'];y=c['y']
                dx=19 if name.startswith('r8j-') else 18 if name.startswith('r8e-') else 17 if name.startswith(('r8c-','r8d-')) else 21 if name.startswith('fresh-') else 20
                # r8c/d vary offset by family index; exact convention.
                if name.startswith(('r8c-','r8d-')):dx=15+int(name.rsplit('-',1)[1])%3*2
                pos=project(x-dx,y);limits=[11,9]
            else:
                if name.startswith(('r8e-','r8j-')):
                    c=item['slots'][0]['choices'][0];x=c['x'];y=c['y']-(64 if name.startswith('r8e-') else 61)
                    # Text drawn left/top anchored: center falls to its right.
                    pos=project(x+24,y+5);limits=[35,13]
                else:
                    b=block['writingBoxes'][0];pos=project(b['x']+b['width']*2,b['y']-(11 if name.startswith('fresh-') else 12));limits=[32,12]
            labels.append(dict(id=ident,kind=kind,number=num,anchor=pos,tolerance=limits,invalid=ident in f.get('invalidPrint',[])))
    truth.append(dict(family=name,partition=part,labels=labels))
(out/'r2-inputs.json').write_text(json.dumps(manifest))
Path('mirage-r2-truth.json').write_text(json.dumps(truth))
print('MIRAGE_R2_INPUTS '+json.dumps({'pages':len(manifest),'heldout':sum(p['partition']=='heldout' for p in manifest),'crops':sum(len(p['arms']) for p in manifest)}))
