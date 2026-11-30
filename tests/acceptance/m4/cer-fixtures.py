"""Public synthetic classroom fixture. No original answer sheet or student data."""
from importlib.util import spec_from_file_location, module_from_spec
from pathlib import Path
from copy import deepcopy
import json
from PIL import ImageDraw, Image
spec=spec_from_file_location('numerical',Path(__file__).with_name('numerical-photos.py'))
n=module_from_spec(spec)
spec.loader.exec_module(n)
P=n.P
P.OUT.mkdir(exist_ok=True)
# Four narrow NR regions across the top, two MC columns, two writing areas.
blocks=[
 P.mc_block('left',78,[91.5,112.5,154.75,176,197.25,218.5,240,261,282.25],1),
 P.mc_block('right',205,[91.5,112.5,133.75,176,197.25],10),
 *[P.nr_block(i,x,pitch,163.7,11.4,122,22,4.15) for i,(x,pitch) in enumerate(zip([321,389,457,525],[14.1]*4),1)]
]
written=[P.bounds(42,313,529,201),P.bounds(42,531,529,212)]
for b in blocks:
 if b['kind']=='nr':
  for s in b['items'][0]['slots']:
   for c in s['choices']:
    if c['symbol']=='0': c['radius']*=.82
    if c['symbol']=='.': c['radius']*=.65
blank=P.render(blocks,written,'Classroom CER')
# Use filled-circle marks and nonzero NR digits to avoid ambiguous blank/format scoring.
answers={f'MC{i}':'ABCD'[(i-1)%4] for i in range(1,15)}
answers.update(NR1='12.7',NR2='7.25',NR3='3142',NR4='9.65')
key,_=P.marked(blank,blocks,[],answers,pencil=True)
student,_=P.marked(blank,blocks,written,answers,pencil=True)
wrong=deepcopy(blocks)
for slot in wrong[-1]['items'][0]['slots']:
 next(c for c in slot['choices'] if c['symbol']=='4')['y']+=5.8
wrong_image=P.render(wrong,written,'Classroom CER')
def photo(name,image,pose):
 return n.photo('cer-'+name,image,pose,0,(147,144,145))
def print_shift(image):
    # Different placement/scale of the *print*, not a change to the paper pose.
    sx,sy,dx,dy=.98,1.06,7,-37
    return image.transform(image.size,Image.Transform.AFFINE,(1/sx,0,-dx*P.SCALE/sx,0,1/sy,-dy*P.SCALE/sy),Image.Resampling.BICUBIC,fillcolor=(250,249,247))
wrong_key,_=P.marked(wrong_image,wrong,[],answers,pencil=True)
data={'shiftedKey':photo('shifted-key',print_shift(key),1),'shiftedStudent':photo('shifted-student',print_shift(student),3),'shiftedWrong':photo('shifted-wrong',print_shift(wrong_key),1),'blank':photo('blank',blank,0),'key':photo('key',key,1),'student':photo('student',student,3),'wrong':photo('wrong',wrong_image,1),'components':blocks,'answers':answers}
# Small differential printing/camera distortions at separate NR blocks.
# More challenging than the global-only SC-CR shift, but much less than a
# full digit pitch. The known row order and answer identity must not move.
def translate_block(block,dx,dy):
    for q in [block['bounds'],*block.get('writingBoxes',[])]:
        q['x']+=dx; q['y']+=dy
    for item in block['items']:
        item['bounds']['x']+=dx; item['bounds']['y']+=dy
        for c in item.get('choices',[]) or [q for s in item['slots'] for q in s['choices']]:
            c['x']+=dx; c['y']+=dy
local=deepcopy(blocks)
translate_block(local[2],1.95,-.65)
translate_block(local[4],-1.85,.75)
local_blank=P.render(local,written,'Classroom CER')
local_key,_=P.marked(local_blank,local,[],answers,pencil=True)
data['localKey']=photo('local-key',print_shift(local_key),1)
local_wrong=deepcopy(local)
for slot in local_wrong[-1]['items'][0]['slots']:
    next(c for c in slot['choices'] if c['symbol']=='4')['y']+=5.8
local_wrong_image=P.render(local_wrong,written,'Classroom CER')
local_wrong_key,_=P.marked(local_wrong_image,local_wrong,[],answers,pencil=True)
data['localWrong']=photo('local-wrong',print_shift(local_wrong_key),1)
solid,_=P.marked(blank,blocks,[],answers,pencil=False)
data['solidKey']=photo('solid-key',print_shift(solid),3)
# Same four writing boxes, populated independently of optical marks. Render
# simple handwritten-like pen strokes with distinct widths and slants.
written_key=key.copy()
draw=ImageDraw.Draw(written_key)
for block in blocks:
    if block['kind']!='nr': continue
    item=block['items'][0]
    for box,symbol in zip(block['writingBoxes'],answers[item['id']]):
        x=box['x']+box['width']/2
        y=box['y']+box['height']/2
        P.text(draw,x,y,symbol,13,False,'mm')
data['writingKey']=photo('writing-key',written_key,1)

# DTR: genuine pixel-level local affine warps of independently photographed
# marked pages, not just synthetic coordinate correspondences. The transform
# applies to both printed digits and marks. Distorted blocks have distinct
# shear/scale and gradual MC drift, and retain their true question identities.
def warp_region(image, box, sx, sy, shx, shy, dx, dy):
    rect=P.scaled(box)
    patch=image.crop(rect)
    w,h=patch.size
    determinant=sx*sy-shx*shy
    a,b,c,d=sy/determinant,-shx/determinant,-shy/determinant,sx/determinant
    cx,cy=w/2,h/2
    tx=cx-a*(cx+dx*P.SCALE)-b*(cy+dy*P.SCALE)
    ty=cy-c*(cx+dx*P.SCALE)-d*(cy+dy*P.SCALE)
    patch=patch.transform(patch.size,Image.Transform.AFFINE,(a,b,tx,c,d,ty),Image.Resampling.BICUBIC,fillcolor=(250,249,247))
    image.paste(patch,rect[:2])
def deform(image, strength):
    output=image.copy()
    warp_region(output,(42,69,149,297),1,1-.018*strength,-.013*strength,.002*strength,.4,-1.2*strength)
    warp_region(output,(448,109,516,288),1+.017*strength,1-.024*strength,.020*strength,0,-.5,.4)
    warp_region(output,(516,109,584,288),1-.018*strength,1+.026*strength,-.020*strength,.010*strength,.7,-.5)
    return output
for strength in [.75,1.0]:
    label=str(strength).replace('.','')
    data['dtrKey'+label]=photo('dtr-key-'+label,print_shift(deform(key,strength)),1)
    data['dtrStudent'+label]=photo('dtr-student-'+label,print_shift(deform(student,strength)),3)
    data['dtrWrong'+label]=photo('dtr-wrong-'+label,print_shift(deform(wrong_key,strength)),1)

data['r1ThreeBlank']=photo('r1-three-blank',P.render(blocks[:-1],written,'Classroom CER'),0)
# R4: A damaged answer row on an otherwise correct completed sheet. Two
# outlines remain and printed numbering outside the response ink is retained.
# This tests incomplete evidence, not a wrong-layout digit-row shift.
partial=student.copy()
draw=ImageDraw.Draw(partial)
for q in blocks[0]['items'][4]['choices'][2:]:
    x,y,r=q['x'],q['y'],q['radius']+1.5
    draw.rectangle(P.scaled((x-r,y-r,x+r,y+r)),fill=(250,249,247))
data['r4Partial']=photo('r4-partial',partial,0)
# R5 key with two damaged NR3 rows, unchanged identities and all other
# genuine responses. Independent photo and print deformation.
partial_key=key.copy()
draw=ImageDraw.Draw(partial_key)
for slot in blocks[4]['items'][0]['slots']:
    for q in slot['choices']:
        if q['symbol'] not in ['5','6']: continue
        x,y,r=q['x'],q['y'],q['radius']+1
        draw.rectangle(P.scaled((x-r,y-r,x+r,y+r)),fill=(250,249,247))
data['r5PartialKey']=photo('r5-partial-key',print_shift(partial_key),1)
(P.OUT/'cer-oracle.json').write_text(json.dumps(data,indent=2)+'\n')
print('CER fixture: 14 MC, 4 NR, two WR areas, smaller zero/decimal rings, independently posed photographs')
