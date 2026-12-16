"""Pinned public weights. No third party model code is executed."""
from pathlib import Path
import hashlib,os,time
import numpy as np
import onnxruntime as ort
from scipy.special import softmax
from urllib.request import urlopen
folder=Path(os.environ['MODELS'])
models={
 'ts':('tsilva/mnist-classifier-cnn','bfe6018dd761ae5b16b485addb66f342ef466821','model.onnx','6d08004733080e83d458f5a5cb61c61344d4d526ee7914b4110779b9debad5ef'),
 'lenet5':('Acciolyyy/lenet5-mnist-unb','6705864693de035b17c7f391976d9cb42a7b767c','model.onnx','6d2f8827e1a6aad73ccf8f04bf7f425bf82000cb2b58691a09b874f94f65c83f'),
 'lenet':('vtemplier/LeNet_MNIST','33bdb7d04703ad9cbc1b302376222c48fca7e57c','lenet_mnist.onnx','751b7c49883885e44e1a5f4bb05dda00e66b89a9552b0817ed246f15d37bdaec'),
 'mnist-12':('onnxmodelzoo/mnist-12','1cd752f4a3d818fa215aa621c78b8a10a4a1a3a5','mnist-12.onnx','5c688690f8bacf667d4c2074af5ad0646ca328d7ab03eccf944a65b320171bdd'),
 'mnist-12-int8':('onnxmodelzoo/mnist-12-int8','259420f18bcb345da3c1bfed35528cdff2537192','mnist-12-int8.onnx','5eac0752eecf4991a5e4157cf31a186f2c61090494019e87979ac17df1dae253')}
def model(k):
 repo,rev,file,digest=models[k]
 path=folder/(k+'.onnx')
 if not path.exists():
  path.write_bytes(urlopen(f'https://huggingface.co/{repo}/resolve/{rev}/{file}').read())
 assert hashlib.sha256(path.read_bytes()).hexdigest()==digest
 opt=ort.SessionOptions();opt.intra_op_num_threads=1;opt.inter_op_num_threads=1
 return ort.InferenceSession(str(path),opt,providers=['CPUExecutionProvider'])
def predict(m,x,norm):
 i=m.get_inputs()[0]
 step=1 if i.shape[0]==1 else 64
 data=x.astype('f').reshape(-1,1,28,28)
 if norm:data=(data-.1307)/.3081
 t=time.perf_counter()
 y=np.concatenate([m.run(None,{i.name:data[j:j+step]})[0] for j in range(0,len(data),step)])
 p=y if np.all(y>=0) and np.allclose(y.sum(1),1,atol=.00001) else softmax(y,axis=1)
 assert np.isfinite(p).all()
 return p,(time.perf_counter()-t)*1000/len(data)
if __name__=='__main__':
 import gzip
 root=Path(os.environ['MNIST'])
 x=np.frombuffer(gzip.decompress((root/'t10k-images-idx3-ubyte.gz').read_bytes()),'u1',offset=16).reshape(-1,784)[:600]/255
 y=np.frombuffer(gzip.decompress((root/'t10k-labels-idx1-ubyte.gz').read_bytes()),'u1',offset=8)[:600]
 for k in models:
  m=model(k)
  for norm in [False,True]:
   p,ms=predict(m,x,norm)
   print(k,norm,sum(p.argmax(1)==y),ms,flush=True)
  if k=="mnist-12-int8":print(k,"raw",sum(predict(m,x*255,False)[0].argmax(1)==y))
