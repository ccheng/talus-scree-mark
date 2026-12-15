"""Resample public sklearn digits into a fixed 28x28 external control."""
import sys
import numpy as np
from sklearn.datasets import load_digits
from scipy.ndimage import zoom
d=load_digits()
pixels=np.pad(zoom(d.images,(1,2.75,2.75),order=1),((0,0),(3,3),(3,3)))
open(sys.argv[1],'wb').write(d.target.astype('u1').tobytes()+np.rint(pixels*15.9).astype('u1').tobytes())
