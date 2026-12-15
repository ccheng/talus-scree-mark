from metrics import *
x,y=load('train')
v,t=load('valid')
name=sys.argv[2]
dims=int(name.split('-')[0])
start=time.time()
if name.endswith('svm'):
    model=LinearSVC(dual=False,C=1,max_iter=1500)
else:
    model=MLPClassifier(tuple(map(int,name.split('-')[1:])),random_state=65,batch_size=256,max_iter=22,tol=0)
model.fit(x[:,:dims],y)
if name.endswith('svm'):
    layers=[(model.coef_.T,model.intercept_)]
else: layers=list(zip(model.coefs_,model.intercepts_))
bundle=dict(id=name,inputs=dims,layers=[pack(a,b) for a,b in layers])
bundle['correct']=acc(logits(bundle,v),t)
print(name,bundle['correct'],round(time.time()-start,2),flush=True)
(p/(name+'.json')).write_text(json.dumps(bundle))
