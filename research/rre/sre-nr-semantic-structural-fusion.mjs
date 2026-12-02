// Research-only. Preserve original classifier and structural decisions.
function instrumentClassifier(s){
 const a='function createClassifier({hog324,infer,weights,bank,labels}){',b='return {digit:order[0],alternative:order[1],distance:ds[order[0]],margin:ds[order[1]]-ds[order[0]],cnn,cnnMargin:';
 if(s.split(a).length!==2||s.split(b).length!==2)throw Error('classifier contract');
 return s.replace(a,'function createClassifier({hog324,infer,weights,bank,labels,trace=()=>{}}){').replace(b,'trace({kind:"glyph",hog:Array.from(f),distances:ds.map(v=>Number.isFinite(v)?v:null),logits:Array.from(logits),width:w,height:h,aspect});'+b);
}
function instrumentStructure(s){
 const change=(a,b)=>{if(s.split(a).length!==2)throw Error('structure contract '+a);s=s.replace(a,b);};
 change('function corroborateStructure(im,w,h,grid){','function corroborateStructure(im,w,h,grid,trace=()=>{}){');
 change('if(Math.min(...across)<.60)continue;','trace({kind:"header-horizontal",left,right,top,bottom,across});if(Math.min(...across)<.60)continue;');
 change('if(minimum>=.60&&(!best||score>best.score))','trace({kind:"header-full",left,right,top,bottom,across,vertical,minimum,score});if(minimum>=.60&&(!best||score>best.score))');
 change('const q=dot(c+dx,r,k*p);if(q&&','const q=dot(c+dx,r,k*p);trace({kind:"decimal",column:c,offset:dx,row:r,radius:k*p,measurement:q});if(q&&');
 return s;
}
function classifierContract(original,shadow){
 const labels=Array.from({length:10},(_,i)=>String(i)),bank=Float32Array.from({length:3240},(_,i)=>Math.sin(i*.025)*.1),weights=new Float32Array(9098);
 // Deterministic injected callbacks only; this verifies surfacing, NOT trained model accuracy.
 const hog324=im=>Array.from({length:324},(_,i)=>im[i]/255),infer=im=>Array.from({length:10},(_,i)=>im[i]*.2+i*.1),config={labels,bank,weights,hog324,infer},traces=[];
 const a=original(config),b=shadow({...config,trace:t=>traces.push(t)});
 for(let k=0;k<10;k++){const m=Uint8Array.from({length:35},(_,i)=>Number((i+k)%3===0));if(JSON.stringify(a(m,5,7,5/7))!==JSON.stringify(b(m,5,7,5/7)))throw Error('classifier parity');}
 if(traces.some(t=>t.hog.length!==324||t.distances.length!==10||t.logits.length!==10))throw Error('vector shape');return {checks:10,trace:traces[0]};
}
function structureControls(old,shadow){
 const results=[];for(const kind of ['ordinary','missing-header','missing-dot','extra-dot','no-structure']){
 const w=200,h=340,p=24,o=[65,93],m=[o,[p,0],[0,p]],im=new Uint8Array(w*h).fill(245),put=(x,y,v)=>{if(x>=0&&y>=0&&x<w&&y<h)im[y*w+x]=v;},line=(x1,y1,x2,y2)=>{const n=Math.max(Math.abs(x2-x1),Math.abs(y2-y1));for(let i=0;i<=n;i++){let x=Math.round(x1+(x2-x1)*i/n),y=Math.round(y1+(y2-y1)*i/n);put(x,y,20);}};
 const circle=(cx,cy,r)=>{for(let y=Math.floor(cy-r-2);y<=cy+r+2;y++)for(let x=Math.floor(cx-r-2);x<=cx+r+2;x++){const d=Math.hypot(x-cx,y-cy);if(Math.abs(d-r)<.9||d<1.5)put(x,y,22);}};
 if(kind!=='no-structure'&&kind!=='missing-header'){const x=o[0]-12,y=o[1]-58,b=o[1]-31;line(x,y,x+96,y);line(x,b,x+96,b);for(let j=0;j<=4;j++)line(x+j*24,y,x+j*24,b);}
 if(kind!=='no-structure'){circle(o[0]+24,o[1]-22,7.2);if(kind!=='missing-dot')circle(o[0]+48,o[1]-22,7.2);if(kind==='extra-dot')circle(o[0],o[1]-22,7.2);}
 const grid={status:'provisional',affine:m,pitch:[p,p]},trace=[],a=old(im,w,h,grid),b=shadow(im,w,h,grid,t=>trace.push(t));if(JSON.stringify(a)!==JSON.stringify(b))throw Error('structure parity');
 const horizontal=trace.filter(t=>t.kind==='header-horizontal'),headers=trace.filter(t=>t.kind==='header-full'),dots=trace.filter(t=>t.kind==='decimal'),best=Array.from({length:4},(_,c)=>dots.filter(t=>t.column===c&&t.measurement).sort((a,b)=>b.measurement.score-a.measurement.score)[0]?.measurement??null);
 results.push({kind,headerVerified:a.headerVerified,decimalSupported:a.decimalSupported,complete:a.completeStructuralProposal,horizontal:horizontal.length,full:headers.length,decimalCandidates:dots.length, bestDecimal:best, maxHorizontal:Math.max(...horizontal.map(t=>Math.min(...t.across))),bestHeader:headers.length?Math.max(...headers.map(t=>t.minimum)):null});
 }return results;
}
function semanticGeometryCorpus(auditSites,auditGeometry,shadowGeometry){
 const out=[];for(let family=0;family<40;family++){
 let seed=(71717+family*7919)>>>0;const u=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return(seed+.5)/4294967296;};
 const kind=['affine','mild-quadratic','strong-quadratic','noisy-affine','sparse','contradictory','alternating','outlier'][family%8],p=24,o=[80,80],truth=[],glyphs=[];
 const magnitude=kind==='mild-quadratic'?1.5+u()*1.5:kind==='strong-quadratic'?4+u()*2:0;
 const noise=kind==='noisy-affine'?1.7:kind==='outlier'?.5:.24;
 for(let i=0;i<40;i++){const c=i%4,r=Math.floor(i/4),y=(r-4.5)/4.5,x=(c-1.5)/1.5,dx=magnitude*(y*y-.4)+(kind==='alternating'?(c%2?1:-1)*2.1:0);const point=[o[0]+p*c+dx,o[1]+25*r+magnitude*.4*x*y];truth.push(point);
 if(kind==='sparse'&&i%5===0)continue;
 let d=r;if(kind==='contradictory'&&i%11===0)d=(r+1)%10;
 const e=kind==='outlier'&&i%13===0?4.5:0;
 glyphs.push([point[0]+(u()-.5)*2*noise+e,point[1]+(u()-.5)*2*noise,9,12,d,.18+u()*.25,.4+u()*.3,d,.5+u()]);
 }
 // Known nominal lattice, not oracle deformed geometry. Hold out groups inside original CV.
 const grid={status:'provisional',centers:Array.from({length:40},(_,i)=>[o[0]+p*(i%4),o[1]+25*Math.floor(i/4)]),pitch:[p,25]},audit=auditSites(grid,glyphs),trace=[],a=auditGeometry(grid,audit),b=shadowGeometry(grid,audit,t=>trace.push(t));if(JSON.stringify(a)!==JSON.stringify(b))throw Error('geometry parity');
 const q=trace[0],err=centers=>Math.sqrt(centers.reduce((s,v,i)=>s+(v[0]-truth[i][0])**2+(v[1]-truth[i][1])**2,0)/40),aff=q?.affine,quad=q?.quadratic;
 if(!aff||!quad)continue;
 out.push({family,kind,contradictions:audit.contradictions.length,uncertain:audit.uncertain.length,witnesses:q.witnesses,originalStatus:a.status,features:[q.maxResidual,aff.rms,aff.max,quad.rms,quad.max,aff.rms-quad.rms,aff.max-quad.max,q.witnesses/40],affineError:err(aff.centers),quadraticError:err(quad.centers),affine:aff.centers,quadratic:quad.centers,truth});
 }return out;
}
function compareGeometry(rows){
 const train=rows.filter(r=>r.family<24&&!r.contradictions),test=rows.filter(r=>r.family>=24);
 // Train a one-dimensional reliability slope on CV gain; compare equal/fixed and CV-conditioned mixtures.
 const weights=[0,.25,.5,.75,1],blend=(r,w)=>Math.sqrt(r.affine.reduce((s,a,i)=>s+(a[0]*(1-w)+r.quadratic[i][0]*w-r.truth[i][0])**2+(a[1]*(1-w)+r.quadratic[i][1]*w-r.truth[i][1])**2,0)/40);
 const fixed=weights.map(w=>({w,loss:train.reduce((s,r)=>s+blend(r,w)**2,0)/train.length})).sort((a,b)=>a.loss-b.loss)[0].w;
 const slopes=[0,5,10,20,40,80,160],biases=[-3,-2,-1,0,1],sig=z=>1/(1+Math.exp(-z)),fits=[];
 for(const slope of slopes)for(const bias of biases){const loss=train.reduce((s,r)=>s+blend(r,sig(bias+slope*r.features[5]))**2,0)/train.length;fits.push({slope,bias,loss});}fits.sort((a,b)=>a.loss-b.loss);const fit=fits[0];
 const evaluated=test.map(r=>{const w=sig(fit.bias+fit.slope*r.features[5]);return {family:r.family,kind:r.kind,contradictions:r.contradictions,originalStatus:r.originalStatus,affine:r.affineError,quadratic:r.quadraticError,fixed:blend(r,fixed),adaptive:blend(r,w),weight:w,cvGain:r.features[5]};});
 const clean=evaluated.filter(r=>!r.contradictions),summary={};for(const k of ['affine','quadratic','fixed','adaptive'])summary[k]=clean.reduce((s,r)=>s+r[k],0)/clean.length;
 return {train:train.length,test:test.length,validGeometryTest:clean.length,fixed,fit,summary,evaluated};
}
export {instrumentClassifier,instrumentStructure,classifierContract,structureControls,semanticGeometryCorpus,compareGeometry};
