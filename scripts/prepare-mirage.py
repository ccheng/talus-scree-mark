import hashlib,json,pathlib,urllib.request
out=pathlib.Path("mirage-r1-runtime");out.mkdir(exist_ok=True)
def get(url):
    with urllib.request.urlopen(url,timeout=120) as f:return f.read()
def rev(repo,prefix):
    data=json.loads(get(f"https://huggingface.co/api/models/Cactus-Compute/{repo}/revision/{prefix}"))
    sha=data["sha"]
    assert sha.startswith(prefix),sha
    return sha
engine=rev("cactus","7a7cdae")
model=rev("mirage","76c1e9e")
root=f"https://huggingface.co/Cactus-Compute/cactus/resolve/{engine}/releases/4.2.2/"
manifest=json.loads(get(root+"manifest.json"))
(out/"upstream-manifest.json").write_text(json.dumps(manifest,indent=2))
def find_hash(obj,path):
    if isinstance(obj,dict):
        if path in obj:
            v=obj[path]
            if isinstance(v,str) and len(v)==64:return v
            if isinstance(v,dict) and "sha256" in v:return v["sha256"]
        if any(obj.get(k)==path for k in ("path","file","name","filename")) and "sha256" in obj:return obj["sha256"]
        for v in obj.values():
            r=find_hash(v,path)
            if r:return r
    if isinstance(obj,list):
        for v in obj:
            r=find_hash(v,path)
            if r:return r
    return None
records={}
for name in ("cactus.js","cactus.wasm","cactus.h"):
    path="wasm/"+name
    raw=get(root+path);digest=hashlib.sha256(raw).hexdigest()
    expected=find_hash(manifest,path)
    if not expected:
        # Some manifests nest file maps under a target key.
        target=manifest.get("targets",{}).get("wasm",{}) if isinstance(manifest.get("targets"),dict) else {}
        expected=find_hash(target,name)
    if not expected or digest!=expected:
        raise RuntimeError(f"Manifest checksum missing or mismatch for {path}: {expected} != {digest}")
    (out/name).write_bytes(raw);records[name]={"bytes":len(raw),"sha256":digest}
weights=get(f"https://huggingface.co/Cactus-Compute/mirage/resolve/{model}/mirage.cact")
digest=hashlib.sha256(weights).hexdigest()
assert digest=="4249a0f7515272ff76b9414bec17d7e7daf84b15b66c7fb4f17fce1e66f9f237"
(out/"mirage.cact").write_bytes(weights)
records["mirage.cact"]={"bytes":len(weights),"sha256":digest}
(out/"LICENSE").write_bytes(get(root+"LICENSE"))
(out/"provenance.json").write_text(json.dumps({"engineRevision":engine,"modelRevision":model,"engineVersion":"4.2.2","files":records},indent=2))
print(json.dumps(records))

(out/'MODEL-CARD.md').write_bytes(get(f'https://huggingface.co/Cactus-Compute/mirage/resolve/{model}/README.md'))
