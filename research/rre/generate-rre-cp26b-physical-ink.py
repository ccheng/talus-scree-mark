"""CP26b paired control: change only the six new full-fill conditions to multiplicative ink; preserve all prior fixtures, labels, poses and seeds."""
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
    ref=save(f'cp26b-{family}-enroll',blank,enroll,5)
    cases=[]
    for k,style in enumerate(['solid','pen','pencil']):
        truth={i['id']:(None if j==k+2 else rng.choice([c['symbol'] for c in i['choices']])) for j,i in enumerate(mc['items'])}
        truth.update(dict(zip(['NR1','NR2','NR3','NR4'],[['8   ','6.24','    ','351 '],['1.25','73  ','0.06','9   '],['42  ','    ','5.12','0   ']][k])))
        im=blank.copy();d=ImageDraw.Draw(im)
        for b in blocks:
            for it in b['items']:
                value=truth[it['id']]
                groups=[it['choices']] if it['kind']=='mc' else [a['choices'] for a in it['slots']]
                for g,ch in zip(groups,value or ''):
                    if ch!=' ':ink(d,next(c for c in g if c['symbol']==ch),style,rng)
        review={}
        if k==2:
            i=mc['items'][0];c=next(c for c in i['choices'] if c['symbol']!=truth[i['id']]);ink(d,c,style,rng);review[i['id']]='multiple'
            s=blocks[1]['items'][0]['slots'][0];ink(d,next(c for c in s['choices'] if c['symbol']!='4'),style,rng);review['NR1']='multiple'
        # Preserve the original RNG sequence and exact pen render. Reuse its
        # truth, pose and shading for all four experimental cells.
        if k==1:
            penTruth=truth.copy()
            solid=blank.copy(); sd=ImageDraw.Draw(solid)
            for block in blocks:
                for it in block['items']:
                    groups=[it['choices']] if it['kind']=='mc' else [s['choices'] for s in it['slots']]
                    for group,ch in zip(groups,truth[it['id']] or ''):
                        if ch!=' ':ink(sd,next(c for c in group if c['symbol']==ch),'solid',rng)
            for inkstyle,base in [('solid',solid),('pen',im)]:
                for curved in [False,True]:
                    name=inkstyle+('-curved' if curved else '-flat')
                    sheet=P.curl_response_sheet(base.copy(),across=1.3,down=1.6) if curved else base.copy()
                    cases.append(dict(name=name,ink=inkstyle,curved=curved,warp=[1.3,1.6] if curved else [0,0],valid=True,truth=truth,review={},**save(f'cp26b-{family}-{name}',sheet,poses[k],12+9*k)))
            # Additional deformation direction, not used to choose the model.
            sheet=P.curl_response_sheet(im.copy(),across=-2.2,down=2.4)
            cases.append(dict(name='pen-fresh-curve',ink='pen',curved=True,warp=[-2.2,2.4],valid=True,truth=truth,review={},**save(f'cp26b-{family}-fresh-curve',sheet,poses[k],12+9*k)))
        if k==2:
            # Preserve the declared multiple marks; add a triple-mark response.
            item=mc['items'][1]
            for c in item['choices']:
                if c['symbol']!=truth[item['id']]: ink(d,c,'pencil',rng)
            review[item['id']]='multiple'
            # Faint ink on an otherwise blank MC response, intentionally unsafe.
            item=mc['items'][k+2];c=item['choices'][0]
            x,y,r=(c[t] for t in ('x','y','radius'))
            d.line([P.scaled((x-.35*r,y-.18*r)),P.scaled((x+.36*r,y+.17*r))],fill=(125,125,125),width=3)
            review[item['id']]='weak'
            # Erasure remnant on a blank NR item; conservative review or blank acceptable.
            s=blocks[2]['items'][0]['slots'][0];c=s['choices'][2]
            n.draw_mark(d,c,'erased',123+family)
            cases.append(dict(name='ambiguous-marks',valid=True,truth=truth,review=review,**save(f'cp26b-{family}-ambiguous',im,poses[2],23)))
            cases.append(dict(name='ambiguous-curved',valid=True,truth=truth,review=review,**save(f'cp26b-{family}-ambiguous-curved',P.curl_response_sheet(im,across=1.3,down=1.6),poses[1],21)))
    # Preserve title/content for the isolated displaced MC-row negative.
    moved=deepcopy(blocks)
    for c in moved[0]['items'][3]['choices']: c['y']+=8
    for curved in [False,True]:
        name='wrong-mc-row'+('-curved' if curved else '-flat')
        sheet=P.render(moved,[],f'Invented RRE family {family}')
        if curved: sheet=P.curl_response_sheet(sheet,across=1.3,down=1.6)
        cases.append(dict(name=name,valid=False,warp=[1.3,1.6] if curved else [0,0],**save(f'cp26b-{family}-{name}',sheet,poses[1],21)))
    cases.append(dict(name='wrong-title',valid=False,warp=[0,0],**save(f'cp26b-{family}-wrong-title',P.render(blocks,[],'Unrelated geography exam'),poses[1],21)))
    wrong=deepcopy(blocks)
    for slot in wrong[2]['items'][0]['slots']:
        next(c for c in slot['choices'] if c['symbol']=='5')['y']+=7
    cases.append(dict(name='wrong-row',valid=False,**save(f'cp26b-{family}-wrong',P.render(wrong,[],'Invented wrong row'),poses[1],15)))
    # Enroll a visually similar alternative independently, no answer key involved.
    alt=P.render(blocks,[],'Unrelated geography exam')
    altref=save(f'cp26b-{family}-alternate-enroll',alt,enroll,5)
    # Add a same-layout alternative with the SAME title but one changed local heading.
    local=blank.copy(); d=ImageDraw.Draw(local)
    d.rectangle(P.scaled((36,59,150,78)),fill=(250,249,247))
    P.text(d,40,63,'Short answer',11,True)
    cases.append(dict(name='wrong-local-text',valid=False,**save(f'cp26b-{family}-local',local,poses[1],21)))
    missing=blank.copy(); d=ImageDraw.Draw(missing)
    d.rectangle(P.scaled((35,36,410,57)),fill=(250,249,247))
    cases.append(dict(name='missing-title',valid=False,**save(f'cp26b-{family}-missing-title',missing,poses[1],21)))
    repeated=blank.copy();d=ImageDraw.Draw(repeated)
    d.rectangle(P.scaled((35,36,410,57)),fill=(250,249,247))
    P.text(d,40,40,'Practice survey – Practice survey',16,True)
    cases.append(dict(name='repeated-title',valid=False,**save(f'cp26b-{family}-repeat',repeated,poses[1],21)))
    # Valid extra degradation with independent capture pose; no changes to printed text.
    valid=solid.copy()
    valid=P.curl_response_sheet(valid,across=.75,down=-1.1).filter(ImageFilter.GaussianBlur(.55))
    cases.append(dict(name='valid-blur',valid=True,truth=penTruth,review={},warp=[.75,-1.1],**save(f'cp26b-{family}-blur',valid,poses[0],31)))
    marked_wrong=alt.copy(); dd=ImageDraw.Draw(marked_wrong)
    for block in blocks:
        for item in block['items']:
            for group in ([item['choices']] if item['kind']=='mc' else [s['choices'] for s in item['slots']]):
                ink(dd,group[0],'solid',rng)
    cases.append(dict(name='wrong-title-marked',valid=False,**save(f'cp26b-{family}-wrong-marked',marked_wrong,poses[1],21)))
    # Fresh weak-mark morphologies and a pale, fully filled intended answer.
    # The original CP25 dense mark control is retained unchanged (all choices).
    for name,shade,width,style in [
        ('weak-narrow-dark',75,1,'line'),
        ('weak-broad-light',188,5,'line'),
        ('pale-complete-fill',150,0,'fill')]:
        photo=solid.copy(); d=ImageDraw.Draw(photo); t=penTruth.copy(); rev={}
        item=next(i for i in mc['items'] if t[i['id']] is None)
        c=item['choices'][(family+1)%len(item['choices'])]
        x,y,r=(c[k] for k in ('x','y','radius'))
        if style=='line':
            d.line([P.scaled((x-.57*r,y-.16*r)),P.scaled((x+.57*r,y+.16*r))],fill=(shade,)*3,width=width)
            rev[item['id']]='weak'
        else:
            d.ellipse(P.scaled((x-.78*r,y-.78*r,x+.78*r,y+.78*r)),fill=(shade,)*3)
            t[item['id']]=c['symbol']
        photo=P.curl_response_sheet(photo,across=-.9,down=1.4)
        cases.append(dict(name=name,valid=True,truth=t,review=rev,**save(f'cp26b-{family}-{name}',photo,poses[2],27)))
    # New, non-training photographic conditions with properly completed answers.
    # All marks are full interior fills; lighter marks remain valid, not ambiguous.
    for name,level,blur,blank_fraction in [
        ('pale180',180,.40,0),('pale205',205,.55,0),
        ('pale225',225,.35,0),('mixed-density',None,.75,.25),
        ('blank-heavy',None,.35,.75),('strong-blur',65,1.15,0)]:
        # Draw on a white transmittance mask; multiply the original print.
        mask=Image.new('RGB',blank.size,(255,255,255)); d=ImageDraw.Draw(mask); t={}
        rr=Random(919927+family*104729+sum(map(ord,name)))
        for block in blocks:
            for it in block['items']:
                if it['kind']=='mc':
                    value=None if rr.random()<blank_fraction else rr.choice([c['symbol'] for c in it['choices']])
                    groups=[it['choices']]
                else:
                    value='    ' if rr.random()<blank_fraction else rr.choice(['12.3','0.07','8   ','321 ','7.12','42  '])
                    groups=[a['choices'] for a in it['slots']]
                t[it['id']]=value
                for group,ch in zip(groups,value or ''):
                    if ch==' ':continue
                    c=next(c for c in group if c['symbol']==ch)
                    x,y,r=(c[k] for k in ('x','y','radius'))
                    shade=level if level is not None else rr.choice([65,115,165,190,205])
                    # Match the previous nominal fill on paper RGB 250/249/247.
                    trans=tuple(min(255,round(255*shade/p)) for p in (250,249,247))
                    d.ellipse(P.scaled((x-.78*r,y-.76*r,x+.77*r,y+.79*r)),fill=trans)
        photo=ImageChops.multiply(blank,mask)
        # Before camera transformation no pixel may lighten; unmarked paper is identical.
        assert ImageChops.subtract(photo,blank).getbbox() is None
        assert ImageChops.difference(photo,blank).getbbox() is not None
        photo=P.curl_response_sheet(photo,across=-1.65,down=1.8).filter(ImageFilter.GaussianBlur(blur))
        cases.append(dict(name=name,valid=True,truth=t,review={},**save(f'cp26b-{family}-{name}',photo,poses[family%3],25)))
    return dict(family=f'fresh-{family}',blank=ref,alternate=altref,components=blocks,cases=cases)
(out/'cp26b-registration-manifests.json').write_text(json.dumps([generate(1),generate(2),generate(3)],indent=2))
