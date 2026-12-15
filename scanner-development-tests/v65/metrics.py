import numpy as np, json, sys, base64, time
from pathlib import Path
from scipy.special import softmax
from scipy.optimize import minimize_scalar
from sklearn.svm import LinearSVC
from sklearn.neural_network import MLPClassifier
p=Path(sys.argv[1])
def load(n):
    return np.fromfile(p/(n+'.x'),'<f4').reshape(-1,340),np.fromfile(p/(n+'.y'),'u1')
def pack(a,b):
    z=np.r_[a.ravel(),b]
    scale=float(np.abs(z).max()/32760)
    return dict(output=len(b),scale=scale,weights=base64.b64encode(np.rint(z/scale).astype('<i2')).decode())
def logits(bundle,x):
    z=x[:,:bundle['inputs']].astype(float)
    for i,l in enumerate(bundle['layers']):
        w=np.frombuffer(base64.b64decode(l['weights']),'<i2')*l['scale']
        k=l['output']
        z=(np.maximum(0,z) if i else z)@w[:-k].reshape(-1,k)+w[-k:]
    return z
def acc(logits,y):
    return int((logits.argmax(1)==y).sum())
