"""Only accepts the four original MNIST gzip files with pinned checksums."""
import gzip,hashlib,sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True)
def read(name,md5,skip):
    raw=(src/(name+'.gz')).read_bytes()
    if hashlib.md5(raw).hexdigest()!=md5: raise ValueError('Unexpected data '+name)
    return np.frombuffer(gzip.decompress(raw),np.uint8,offset=skip)
train=read('train-images-idx3-ubyte','f68b3c2dcbeaaa9fbdd348bbdeb94873',16).reshape(-1,28,28)
ty=read('train-labels-idx1-ubyte','d53e105ee54ea40749a09fcbcd1e9432',8)
test=read('t10k-images-idx3-ubyte','9fb629c4189551a2d022fa330f9573f3',16).reshape(-1,28,28)
vy=read('t10k-labels-idx1-ubyte','ec29112dd5afa0611ce80d1b7f02629c',8)
def build(name,x,y,seed,mode):
    rng=np.random.default_rng(seed)
    ri=rng.integers
    labels=np.r_[y,np.repeat([10,11,12],len(y)//10)].astype('u1')
    labels.tofile(out/(name+'.y'))
    with (out/(name+'.raw')).open('wb') as f:
        for i,label in enumerate(labels):
            dirty=mode=='degraded' or (mode=='mixed' and ri(2))
            im=Image.new('L',(36,52))
            d=ImageDraw.Draw(im)
            if label<10:
                digit=Image.fromarray(x[i])
                if dirty:
                    digit=digit.rotate(float(rng.uniform(-13,13)),Image.Resampling.BILINEAR).resize((int(ri(21,34)),int(ri(24,39))),Image.Resampling.BILINEAR)
                im.paste(digit,((36-digit.width)//2+(int(ri(-3,4)) if dirty else 0),(52-digit.height)//2+(int(ri(-6,7)) if dirty else 0)))
            elif label==10:
                a,b,r=map(int,[ri(9,27),ri(29,45),ri(1,4)])
                d.ellipse((a-r,b-r,a+r,b+r),fill=230)
            elif label==12:
                for _ in range(ri(1,5)):
                    d.line([int(ri(4,32)),int(ri(5,47)),int(ri(4,32)),int(ri(5,47))],fill=220,width=int(ri(1,4)))
            d.rectangle((0,0,35,51),outline=185,width=int(ri(1,3)))
            if dirty:
                im=im.filter(ImageFilter.GaussianBlur(float(rng.uniform(.15,.95))))
                a=rng.uniform(221,255)-np.asarray(im)*rng.uniform(.34,.86)+rng.normal(0,2,(52,36))
                pixels=np.clip(a,0,255).astype('u1')
            else: pixels=255-np.asarray(im)
            f.write(pixels.tobytes())
build('train',train[:50000],ty[:50000],651,'mixed')
build('valid',train[50000:55000],ty[50000:55000],652,'mixed')
build('cal',train[55000:],ty[55000:],653,'mixed')
for i,mode in enumerate(['clean','degraded']):build(mode,test,vy,654+i,mode)
