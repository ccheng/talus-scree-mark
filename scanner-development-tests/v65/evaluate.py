from metrics import *
names=['324-svm','340-svm','324-64','340-32','340-64','340-64-32']
models=[json.loads((p/(name+'.json')).read_text()) for name in names]
winner=max(models,key=lambda m:m['correct'])
report={'winner':winner['id'],'validation':{m['id']:m['correct'] for m in models}}
x,y=load('cal')
def calibrate(m):
    z=logits(m,x)
    def loss(temp):
        return -np.log(softmax(z/temp,axis=1)[np.arange(len(y)),y].clip(1e-15)).mean()
    m['temperature']=float(minimize_scalar(loss,bounds=(.03,6),method='bounded').x)
for m in models: calibrate(m)
report['temperature']=winner['temperature']
Path('../../alberta-scanner-test/src/scanner-weights-v65.js').write_text('// Public MNIST and synthetic controls only. Signed Int16, little endian.\nexport default '+json.dumps(winner,separators=(',',':'))+';\n')
def ece(s,hit):
    return sum(abs((s[sel]-hit[sel]).sum()) for j in range(10) if (sel:=(np.minimum(9,(s*10).astype(int))==j)).any())/len(hit)
for name in ['clean','degraded']:
    a,b=load(name)
    cnn=np.fromfile(p/(name+'.cnn'),'u1')
    assert len(cnn)==len(b)==13000
    cn=cnn==b
    z=logits(winner,a)
    pred=z.argmax(1)
    ok=pred==b
    raw=softmax(z,axis=1).max(1)
    score=softmax(z/winner['temperature'],axis=1).max(1)
    pred.astype('u1').tofile(p/(name+'.pred'))
    score.astype('<f8').tofile(p/(name+'.score'))
    results={'models':{m['id']:acc(logits(m,a),b) for m in models},'cnn':int(cn.sum()),'rawECE':float(ece(raw,ok)),'calibratedECE':float(ece(score,ok))}
    results['digitModels']={m['id']:acc(logits(m,a[:10000]),b[:10000]) for m in models}
    for k,mask in [('all',b>=0),('digits',b<10),('dot',b==10),('blank',b==11),('other',b==12)]:
        results[k]={label:int(np.sum(mask&v)) for label,v in [('both',ok&cn),('hogOnly',ok&~cn),('cnnOnly',cn&~ok),('neither',~cn&~ok),('sameWrong',~ok&(pred==cnn)),('high',score>=.99),('highWrong',~ok&(score>=.99))]}
    report[name]=results
Path('results.json').write_text(json.dumps(report,indent=2)+'\n')
# Validation-leading linear control kept alongside the selected FFN.
linear=max((m for m in models if m['id'].endswith('svm')),key=lambda m:m['correct'])
Path('../../alberta-scanner-test/src/scanner-linear-v65.js').write_text('// Linear SVM coefficients only. No training examples.\nexport default '+json.dumps(linear,separators=(',',':'))+';\n')
for name in ['clean','degraded']:
    a,b=load(name)
    z=logits(linear,a)
    z.argmax(1).astype('u1').tofile(p/(name+'.linear.pred'))
    softmax(z/linear['temperature'],axis=1).max(1).astype('<f8').tofile(p/(name+'.linear.score'))
    ffn=logits(winner,a).argmax(1)
    svm=z.argmax(1)
    good=svm==b
    prob=softmax(z/linear['temperature'],axis=1).max(1)
    report[name]['linear']={'temperature':linear['temperature'],'rawECE':float(ece(softmax(z,axis=1).max(1),good)),'calibratedECE':float(ece(prob,good)),'sameWrongDigitsAsFFN':int(((ffn==svm)&~good&(b<10)).sum()),'agreeDigitsWithFFN':int(((ffn==svm)&(b<10)).sum())}
Path('results.json').write_text(json.dumps(report,indent=2)+'\n')
