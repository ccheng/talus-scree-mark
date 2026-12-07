"""Resolve pinned public Paddle OCR models and record bytes/digests/graph shapes.
No user data leaves this runner. Assets are never committed to repository."""
import hashlib,json,pathlib,urllib.request,sys,yaml,onnx
out=pathlib.Path('mirage-r1-runtime');out.mkdir(exist_ok=True)
models={'tiny':('PP-OCRv6_tiny','2ba1506','2612ab3'),'small':('PP-OCRv6_small','28fe589','b8f84f0'),'v5':('PP-OCRv5_mobile','e6f4fa8','ed152b8')}
variant=sys.argv[1]
def get(url):
    with urllib.request.urlopen(url,timeout=120) as r:return r.read()
def dims(v):return [d.dim_value if d.dim_value else d.dim_param or None for d in v.type.tensor_type.shape.dim]
model,dp,rp=models[variant];records={}
for kind,prefix in [('det',dp),('rec',rp)]:
    repo='PaddlePaddle/'+model+'_'+kind+'_onnx'
    meta=json.loads(get('https://huggingface.co/api/models/'+repo+'/revision/'+prefix))
    sha=meta['sha'];assert sha.startswith(prefix)
    root='https://huggingface.co/'+repo+'/resolve/'+sha+'/'
    entry={'repository':repo,'revision':sha,'files':{}}
    for name in ['inference.onnx','inference.yml','README.md']:
        raw=get(root+name);dest=out/(kind+'-'+name);dest.write_bytes(raw)
        entry['files'][name]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
    graph=onnx.load(str(out/(kind+'-inference.onnx')),load_external_data=False).graph
    entry['inputs']=[{'name':v.name,'dims':dims(v)} for v in graph.input]
    entry['outputs']=[{'name':v.name,'dims':dims(v)} for v in graph.output]
    if kind=='rec':
        y=yaml.safe_load((out/'rec-inference.yml').read_text())
        post=y['PostProcess'];dictionary=post.get('character_dict')
        assert isinstance(dictionary,list) and len(dictionary)>100,(post.keys(),type(dictionary))
        (out/'dict.json').write_text(json.dumps(dictionary,ensure_ascii=False))
        entry['dictionaryLength']=len(dictionary)
    records[kind]=entry
(out/'provenance.json').write_text(json.dumps({'variant':variant,'models':records},indent=2))
print('OCR_ASSETS '+json.dumps(records))
