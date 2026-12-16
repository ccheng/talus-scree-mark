set -eu
python - <<'PY'
import numpy as np,json,os
root=os.environ['OUT']
with np.load(root+'/rows0.npz') as data:
 ref={k:data[k][:20].argmax(1).tolist() for k in data if k!='timing'}
assert len(ref)==5
with open(root+'/reference.json','w') as f:json.dump(ref,f)
PY
node ../../scanner-development-tests/v70/wasm.mjs
