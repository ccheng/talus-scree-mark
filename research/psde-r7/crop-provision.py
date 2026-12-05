"""Fetch only pinned public model assets; no images or credentials are transmitted."""
import hashlib,json,pathlib,subprocess,sys,urllib.request
KIND=sys.argv[2]
MODEL,REV,names=({'florence':('onnx-community/Florence-2-base-ft','8d389eeed10bd13060fe9e2a02c6b0fb615589b0',['embed_tokens','vision_encoder','encoder_model','decoder_model_merged']),'smol':('HuggingFaceTB/SmolVLM-256M-Instruct','c2bf2d847b92fbb2abe5a5b6e8825c99efcfade2',['embed_tokens','vision_encoder','decoder_model_merged']),'lfm':('onnx-community/LFM2.5-VL-450M-ONNX','045fea79055cdbcfd380556cd9c6edda0567b590',['embed_tokens','vision_encoder','decoder_model_merged'])})[KIND]
out=pathlib.Path(sys.argv[1]); dest=out/'models'/MODEL;dest.mkdir(parents=True,exist_ok=True)
weights=['onnx/'+x+('_q4.onnx' if KIND=='lfm' else '_quantized.onnx') for x in names]
if KIND=='lfm':weights += [x+'_data' for x in weights]
required=['config.json','tokenizer.json','tokenizer_config.json','preprocessor_config.json']+weights
optional=['generation_config.json','special_tokens_map.json','processor_config.json','added_tokens.json','vocab.json','merges.txt','LICENSE','README.md','chat_template.json','chat_template.jinja','processor_config.json']
url=f'https://huggingface.co/api/models/{MODEL}/revision/{REV}?blobs=true'
with urllib.request.urlopen(url,timeout=30) as f: meta=json.load(f)
assert meta['sha']==REV,meta.get('sha')
files={f['rfilename']:f for f in meta['siblings']}
assert all(x in files for x in required),'Pinned assets unavailable'
selected=required+[x for x in optional if x in files]
assert sum(files[x].get('size',0) for x in selected)<(390_000_000 if KIND=='lfm' else 310_000_000),'Provision size exceeds bound'
records=[]
for name in selected:
 p=dest/name;p.parent.mkdir(parents=True,exist_ok=True)
 subprocess.run(['curl','--fail','--silent','--show-error','--location','--retry','2','--max-time','150','-o',str(p),f'https://huggingface.co/{MODEL}/resolve/{REV}/{name}'],check=True)
 size=p.stat().st_size;h=hashlib.file_digest(p.open('rb'),'sha256').hexdigest()
 m=files[name]
 if m.get('size') is not None:assert m['size']==size,(name,size,m['size'])
 if m.get('lfs',{}).get('sha256'):assert h==m['lfs']['sha256'],name
 records.append({'path':name,'bytes':size,'sha256':h})
 print('R7_ASSET '+json.dumps(records[-1]),flush=True)
assert sum(r['bytes'] for r in records)<(390_000_000 if KIND=='lfm' else 310_000_000)
report={'model':MODEL,'revision':REV,'dtype':'q4' if KIND=='lfm' else 'q8','asset_bytes':sum(r['bytes'] for r in records),'files':records}
(out/'provision.json').write_text(json.dumps(report,indent=2))
print('R7_PROVISION '+json.dumps(report),flush=True)
