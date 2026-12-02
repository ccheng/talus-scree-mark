"""CP27b: new synthetic full-sheet structural and handwriting corroboration controls."""
from pathlib import Path
from importlib.util import module_from_spec, spec_from_file_location
from copy import deepcopy
from random import Random
import sys,json
from PIL import Image,ImageDraw,ImageFilter,ImageChops
root=Path(sys.argv[1]).resolve()
s=spec_from_file_location('n',root/'tests/acceptance/m4/numerical-photos.py')
n=module_from_spec(s);s.loader.exec_module(n);P=n.P
out=P.OUT
out.mkdir(exist_ok=True)
def save(name,im,quad,shade):
    filename='rre-'+name+'.jpg'
    P.capture(im,quad,(163,157,149),shade).save(out/filename,quality=87)
    corners,(w,h)=quad
    return dict(file=filename,width=w,height=h,corners=[dict(x=x,y=y) for x,y in corners])
enroll=([(56,72),(1495,39),(1472,1948),(40,1928)],(1550,2000))
poses=[
 ([(162,130),(1382,88),(1501,1853),(103,1935)],(1630,2020)),
 ([(303,125),(1409,195),(1210,1700),(133,1638)],(1560,1840)),
 ([(78,107),(1490,45),(1432,1937),(141,1960)],(1600,2040))]
def ink(d,c,style,rng):
    x,y,r=(c[k] for k in ('x','y','radius'))
    if style=='solid':
        d.ellipse(P.scaled((x-.7*r,y-.77*r,x+.77*r,y+.69*r)),fill=(50,52,56))
    else:
        # Irregular overlapping strokes, distinct from earlier parallel-line marks.
        for k in range(8):
            dy=(-.63+k*.17)*r; dx=rng.uniform(-.09,.09)*r
            color=(35,45,91) if style=='pen' else (rng.randint(42,83),)*3
            d.line([P.scaled((x-.60*r+dx,y+dy)),P.scaled((x+.57*r+dx,y+dy+rng.uniform(-.16,.16)*r))],fill=color,width=2)
def generate(family):
    rng=Random(284117+family*104729)
    mc=P.mc_block('left-choice',88+family*4,([117,137,160,189,213,240,267,291] if family<3 else [112,134,165,194,218,244,272,298]),1)
    if family>=2:
        for it in mc['items']:
            it['choices'].append(P.bubble('E',it['choices'][-1]['x']+15.5,it['choices'][0]['y'],3.45))
            it['bounds']['width']+=17
        mc['bounds']['width']+=17
    blocks=[mc]
    for i,(x,y,pitch,step,rad) in enumerate([(274,166,18.5,14.3,4.25),(435,170,19.7,13.2,4.6),(276,432,20.1,15.0,4.7),(434,436,17.7,14.1,4.4)],1):
        b=P.nr_block(i,x+family*1.4,pitch+(family-1)*.4,y+(5 if family==3 else 0),step, y-57,28,rad)
        for j,slot in enumerate(b['items'][0]['slots']):
            for c in slot['choices']: c['radius']*=.94+.04*j
        blocks.append(b)
    blank=P.render(blocks,[],f'Invented RRE family {family}')
    ref=save(f'cp27b-{family}-enroll',blank,enroll,5)
    cases=[]
    alt=P.render(blocks,[],'Unrelated geography exam')
    altref=save(f'cp27b-{family}-alternate-enroll',alt,enroll,5)
    # Procedural stroke figures; explicitly NOT human handwriting.
    paths=[
      [(0.30,.12),(.68,.08),(.84,.28),(.82,.70),(.67,.91),(.34,.91),(.17,.67),(.18,.31),(.30,.12)],
      [(.32,.26),(.51,.08),(.51,.91)],
      [(.21,.30),(.32,.12),(.65,.10),(.80,.26),(.74,.44),(.21,.88),(.85,.88)],
      [(.20,.16),(.67,.10),(.80,.28),(.55,.48),(.78,.59),(.80,.76),(.63,.91),(.23,.86)],
      [(.65,.10),(.20,.60),(.84,.60),(.65,.10),(.65,.92)],
      [(.78,.13),(.29,.13),(.24,.46),(.63,.43),(.81,.61),(.72,.84),(.54,.92),(.21,.84)],
      [(.74,.12),(.42,.14),(.20,.48),(.20,.76),(.39,.91),(.66,.89),(.82,.68),(.68,.50),(.42,.47),(.20,.59)],
      [(.19,.13),(.83,.13),(.43,.92)],
      [(.45,.48),(.22,.29),(.31,.13),(.67,.09),(.80,.25),(.62,.43),(.45,.48),(.19,.67),(.26,.86),(.48,.93),(.77,.83),(.80,.63),(.62,.50),(.45,.48)],
      [(.78,.43),(.58,.56),(.31,.55),(.18,.35),(.31,.14),(.58,.10),(.79,.24),(.79,.52),(.62,.85),(.36,.91)]
    ]
    def write(d,box,ch,rr):
        x,y,w,h=(box[k] for k in ('x','y','width','height'))
        if ch==' ': return
        shade=rr.randint(35,85); trans=(shade,)*3
        if ch=='.':
            cx=x+w*.5;cy=y+h*.76;r=min(w,h)*.065
            d.ellipse(P.scaled((cx-r,cy-r,cx+r,cy+r)),fill=trans);return
        strokes=[paths[int(ch)]] if ch.isdigit() else [[(.22,.22),(.78,.78)],[(.78,.22),(.22,.78)]]
        slant=rr.uniform(-.14,.14);ox=rr.uniform(-.035,.035);oy=rr.uniform(-.04,.04)
        for stroke in strokes:
            points=[P.scaled((x+w*(.16+.68*u+slant*(v-.5)+ox),y+h*(.13+.74*v+oy))) for u,v in stroke]
            d.line(points,fill=trans,width=rr.choice([2,3,4]),joint='curve')
    conditions=[
      ('blank-writing',65,'none'),('match-dark',65,'match'),('match-pale',205,'match'),
      ('match-very-pale',225,'match'),('conflict-writing',65,'conflict'),
      ('malformed-writing',65,'malformed'),('multiple-with-writing',65,'multiple'),
      ('writing-only',65,'only'),('missing-header',65,'none'),('shifted-header',65,'none'),
      ('swapped-glyph-row',65,'none')]
    for k,(name,shade,style) in enumerate(conditions):
        rr=Random(1289311+family*104729+k*7919)
        t={i['id']:rr.choice([c['symbol'] for c in i['choices']]) for i in mc['items']}
        values=[['8   ','6.24','73  ','0.06'],['12.3','9   ','42  ','0.07'],['351 ','7.12','8   ','12.3']][family-1]
        t.update(dict(zip(['NR1','NR2','NR3','NR4'],values)))
        handwriting={}; review={}; conflict=[]
        source=blank.copy()
        if name in ('missing-header','shifted-header'):
            d=ImageDraw.Draw(source);boxes=blocks[1]['writingBoxes'];b0=boxes[0];b3=boxes[-1]
            d.rectangle(P.scaled((b0['x']-1,b0['y']-1,b3['x']+b3['width']+1,b0['y']+b0['height']+1)),fill=(250,249,247))
            if name=='shifted-header':
                for b in boxes:
                    x,y,w,h=(b[z] for z in ('x','y','width','height'))
                    d.rectangle(P.scaled((x+7,y,x+w+7,y+h)),outline=P.INK,width=2)
        if name=='swapped-glyph-row':
            d=ImageDraw.Draw(source)
            for sl in blocks[1]['items'][0]['slots']:
                c=next(c for c in sl['choices'] if c['symbol']=='2');x,y,r=(c[z] for z in ('x','y','radius'))
                d.rectangle(P.scaled((x-.68*r,y-.70*r,x+.68*r,y+.70*r)),fill=(250,249,247))
                P.text(d,x,y,'7',6.4,True,'mm')
        mask=Image.new('RGB',source.size,(255,255,255));d=ImageDraw.Draw(mask)
        for b in blocks:
            for it in b['items']:
                value=t[it['id']]
                gs=[it['choices']] if it['kind']=='mc' else [a['choices'] for a in it['slots']]
                if it['kind']=='nr':
                    word=value if style in ('match','multiple','conflict','malformed','only') else '    '
                    if style=='conflict':
                        word=str((int(value[0])+1)%10)+value[1:]
                        conflict.append(it['id'])
                    if style=='malformed':
                        word='X'+value[1:];conflict.append(it['id'])
                    if style=='only':
                        t[it['id']]='    ';value='    ';conflict.append(it['id'])
                    handwriting[it['id']]=word
                    for bx,ch in zip(b['writingBoxes'],word):write(d,bx,ch,rr)
                for g,ch in zip(gs,value or ''):
                    if ch==' ':continue
                    c=next(c for c in g if c['symbol']==ch)
                    x,y,r=(c[z] for z in ('x','y','radius'));trans=tuple(min(255,round(255*shade/p)) for p in (250,249,247))
                    d.ellipse(P.scaled((x-.78*r,y-.76*r,x+.77*r,y+.79*r)),fill=trans)
                if style=='multiple' and it['id']=='NR1':
                    c=next(c for c in gs[0] if c['symbol']!=value[0]);x,y,r=(c[z] for z in ('x','y','radius'))
                    d.ellipse(P.scaled((x-.78*r,y-.76*r,x+.77*r,y+.79*r)),fill=(65,)*3);review[it['id']]='multiple'
        photo=ImageChops.multiply(source,mask)
        assert ImageChops.subtract(photo,source).getbbox() is None
        photo=P.curl_response_sheet(photo,across=-1.65,down=1.8).filter(ImageFilter.GaussianBlur(.45))
        cases.append(dict(name=name,valid=name not in ('missing-header','shifted-header','swapped-glyph-row'),truth=t,review=review,handwriting=handwriting,conflict=conflict,**save(f'cp27b-{family}-{name}',photo,poses[family%3],25)))
    return dict(family=f'fresh-{family}',blank=ref,alternate=altref,components=blocks,cases=cases)
(out/'cp27b-registration-manifests.json').write_text(json.dumps([generate(1),generate(2),generate(3)],indent=2))
