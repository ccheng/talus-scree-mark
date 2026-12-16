"""Cache frozen specialist outputs for a partition, with equal source crops."""
from models import *
from pathlib import Path
import sys,json,base64
from scipy.ndimage import map_coordinates
root=Path(os.environ['OUT'])
sessions={k:model(k) for k in models}
def predictions(rows):
 a=np.frombuffer(b''.join(base64.b64decode(p) for r in rows for p in r['patches']),'u1').reshape(-1,38,38)
 grid=(np.arange(28)+.5)*38/28-.5
 coord=np.array(np.meshgrid(grid,grid,indexing='ij'))
 x=np.stack([map_coordinates(255-p,coord,order=1,output='f') for p in a])
 scores={};timing={}
 for k,m in sessions.items():
  scores[k],timing[k]=predict(m,x if k=='mnist-12-int8' else x/255,k in ('ts','lenet','lenet5'))
 return {**scores,'timing':np.array(list(timing.values()))}
if __name__=='__main__':
 for name in (['rows'+str(n) for n in range(0,4000,50)] if sys.argv[1]=='dev' else
             ['rows'+str(n) for n in range(4000,5000,50)]+['ext'+str(n) for n in range(0,256,50)]):
  file=root/name
  if (root/(name+'.npz')).exists():continue
  while not file.exists() or (name.startswith("ext") and file.read_bytes().count(b"\n") < (12 if name=="ext250" else 100)):time.sleep(3)
  rows=list(map(json.loads,open(file)))
  assert len(rows)==(12 if name=='ext250' else 100)
  np.savez(str(file)+'.npz',**predictions(rows))
