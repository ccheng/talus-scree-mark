"""Acquire exact-release ORT notices and independently inspect distribution.
Only release 1.22.0; no guessed alternative version or generated licence."""
import pathlib,subprocess,tempfile,hashlib,json,zipfile,sys
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def run(*args):return subprocess.check_output(args,stderr=subprocess.STDOUT)
with tempfile.TemporaryDirectory() as tmp:
 p=pathlib.Path(tmp)
 # Git transport avoids the raw-file HTTP endpoint that failed twice.
 git=p/'source';git.mkdir();run('git','-C',str(git),'init','-q')
 try:
  run('git','-C',str(git),'fetch','--depth=1','https://github.com/microsoft/onnxruntime.git','refs/tags/v1.22.0')
  commit=run('git','-C',str(git),'rev-parse','FETCH_HEAD^{commit}').decode().strip()
  license=run('git','-C',str(git),'show',commit+':LICENSE')
  notices=run('git','-C',str(git),'show',commit+':ThirdPartyNotices.txt')
  source={'kind':'upstream-tag','revision':commit,'tag':'v1.22.0'}
 except subprocess.CalledProcessError as e:
  print('Tagged source unavailable:',e.output.decode(errors='replace')[-600:])
  # Official matching-version Python binary distribution contains Microsoft
  # release-level licence and notices. Extract only those, never its runtime.
  run(sys.executable,'-m','pip','download','--only-binary=:all:','--no-deps','onnxruntime==1.22.0','-d',str(p))
  wheel,=p.glob('onnxruntime-1.22.0-*.whl')
  with zipfile.ZipFile(wheel) as z:
   names=z.namelist()
   print('Wheel notice members:',[n for n in names if 'license' in n.lower() or 'notice' in n.lower()])
   def read_name(basename):
    matches=[n for n in names if n.rsplit('/',1)[-1].lower()==basename.lower()]
    if not matches:raise RuntimeError('Missing '+basename)
    contents=[z.read(n) for n in matches]
    if len(set(contents))!=1:raise RuntimeError('Conflicting '+basename)
    return contents[0]
   license=read_name('LICENSE');notices=read_name('ThirdPartyNotices.txt')
  source={'kind':'official-release-wheel','filename':wheel.name,'sha256':hashlib.sha256(wheel.read_bytes()).hexdigest(),'version':'1.22.0','limitation':'Release-level notices, not a web-specific SBOM'}
 assert b'Microsoft' in license and b'Permission is hereby granted' in license and b'WARRANTY' in license
 assert len(notices)>10000 and b'copyright' in notices.lower()
 for name,raw in [('ORT-LICENSE',license),('ORT-NOTICES',notices)]:
  (out/name).write_bytes(raw)
  source[name]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
 (out/'ORT-PROVENANCE.json').write_text(json.dumps(source,indent=2))
 print('ORT_VERIFIED '+json.dumps(source))
