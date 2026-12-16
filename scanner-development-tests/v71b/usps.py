import numpy as np,os,hashlib
from pathlib import Path
from sklearn.datasets import load_svmlight_file
from scipy.ndimage import zoom
root=Path(os.environ['OUT'])
p=root/'usps.bz2'
assert hashlib.sha256(p.read_bytes()).hexdigest()=='3771e9dd6ba685185f89867b6e249233dd74652389f263963b3b741e994b034f'
a,y=load_svmlight_file(str(p))
assert a.shape==(7291,256)
x=np.pad(zoom(a.toarray().reshape(-1,16,16),(1,1.375,1.375),order=1),((0,0),(3,3),(3,3)))
x[:,3:25,3:25]+=1
(root/'b71.bin').write_bytes((y-1).astype('u1').tobytes()+np.rint(127.5*x).clip(0,255).astype('u1').tobytes())
