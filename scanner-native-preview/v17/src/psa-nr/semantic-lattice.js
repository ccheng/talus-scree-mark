
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?(s[(s.length-1)>>1]+s[s.length>>1])/2:NaN};
const norm=a=>Math.hypot(...a);
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const cells=Array.from({length:40},(_,i)=>[i%4,Math.floor(i/4)]);
function bilinear(a,w,h,x,y){x=Math.max(0,Math.min(w-1,x));y=Math.max(0,Math.min(h-1,y));const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,k=Math.min(i+1,w-1),l=Math.min(j+1,h-1);return (a[j*w+i]*(1-u)+a[j*w+k]*u)*(1-v)+(a[l*w+i]*(1-u)+a[l*w+k]*u)*v}
export function normalizeGlyph(mask,w,h,aspect,size){
 const nw=Math.max(1,Math.round(20*Math.min(1,aspect))),nh=Math.max(1,Math.round(20*Math.min(1,1/aspect))),out=new Float32Array(size*size),ox=(size-nw)>>1,oy=(size-nh)>>1;
 for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)out[(oy+y)*size+ox+x]=bilinear(mask,w,h,(x+.5)*w/nw-.5,(y+.5)*h/nh-.5);
 return out;
}
export function createClassifier({hog324,infer,weights,bank,labels}){
 if(weights.length!==9098||bank.length!==labels.length*324)throw Error('model shape');
 return (mask,w,h,aspect)=>{
  const f=hog324(Uint8Array.from(normalizeGlyph(mask,w,h,aspect,24),x=>Math.round(255*x))),ds=Array(10).fill(Infinity);
  for(let i=0;i<labels.length;i++){const d=Number(labels[i]);if(!/^[0-9]$/.test(labels[i]))continue;let q=0;for(let j=0;j<324;j++)q+=(f[j]-bank[i*324+j])**2;ds[d]=Math.min(ds[d],Math.sqrt(q))}
  const order=ds.map((v,i)=>i).sort((a,b)=>ds[a]-ds[b]),logits=infer(normalizeGlyph(mask,w,h,aspect,28),weights),cnn=logits.indexOf(Math.max(...logits));
  return {digit:order[0],alternative:order[1],distance:ds[order[0]],margin:ds[order[1]]-ds[order[0]],cnn,cnnMargin:[...logits].sort((a,b)=>b-a)[0]-[...logits].sort((a,b)=>b-a)[1]};
 };
}
// Bounded connected-component digit localization; does not call any ring detector.
export function locateDigits(im,w,h,classify,{maxCandidates=240}={}){
 if(!(im instanceof Uint8Array)||im.length!==w*h||w<30||h<80||w>900||h>1400||w*h>700000)throw Error('bounded raster required');
 const integral=new Float64Array((w+1)*(h+1)),stride=w+1;
 for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){sum+=im[y*w+x];integral[(y+1)*stride+x+1]=sum+integral[y*stride+x+1]}}
 const out=[],r=Math.max(5,Math.round(h*.025)),minH=Math.max(4,h*.021),maxH=h*.059;
 for(const delta of [8,15]){
  const m=new Uint8Array(w*h),q=new Int32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let l=Math.max(0,x-r),t=Math.max(0,y-r),rr=Math.min(w,x+r+1),b=Math.min(h,y+r+1),mean=(integral[b*stride+rr]-integral[t*stride+rr]-integral[b*stride+l]+integral[t*stride+l])/((rr-l)*(b-t));m[y*w+x]=im[y*w+x]<mean-delta?1:0}
  for(let i=0;i<m.length;i++)if(m[i]){let head=0,end=1,x0=w,x1=0,y0=h,y1=0;q[0]=i;m[i]=0;
   while(head<end){const p=q[head++],x=p%w,y=(p/w)|0;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy;if(u>=0&&u<w&&v>=0&&v<h&&m[v*w+u]){m[v*w+u]=0;q[end++]=v*w+u}}}
   const a=x1-x0+1,b=y1-y0+1,aspect=a/b,fill=end/(a*b),x=(x0+x1)/2,y=(y0+y1)/2;
   if(b<minH||b>maxH||aspect<.19||aspect>1.05||fill<.11||fill>.89||x0===0||y0===0||x1===w-1||y1===h-1)continue;
   
   if(out.length>=maxCandidates*2)throw Error('glyph candidate limit');
   const mask=new Uint8Array(a*b);for(let j=0;j<end;j++){const p=q[j];mask[(((p/w)|0)-y0)*a+p%w-x0]=1}
   const c=classify(mask,a,b,aspect);const v=[x,y,a,b,c.digit,c.distance,c.margin,c.cnn,c.cnnMargin];const prev=out.findIndex(p=>distance([x,y],p)<.18*Math.min(b,p[3]));if(prev<0)out.push(v);else if(c.distance<out[prev][5]-.04)out[prev]=v;
  }
 }
 if(out.length>maxCandidates)throw Error('glyph candidate limit');return out;
}
function solve3(A,b){let m=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<3;i++){let k=i;for(let j=i+1;j<3;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[i],m[k]]=[m[k],m[i]];if(Math.abs(m[i][i])<1e-8)return null;let d=m[i][i];for(let j=i;j<4;j++)m[i][j]/=d;for(let k=0;k<3;k++)if(k!==i){d=m[k][i];for(let j=i;j<4;j++)m[k][j]-=d*m[i][j]}}return m.map(r=>r[3])}
function fit(matches){const A=Array.from({length:3},()=>[0,0,0]),bx=[0,0,0],by=[0,0,0];for(const [i,g] of matches){const v=[1,...cells[i]];for(let j=0;j<3;j++){bx[j]+=v[j]*g[0];by[j]+=v[j]*g[1];for(let k=0;k<3;k++)A[j][k]+=v[j]*v[k]}}const x=solve3(A,bx),y=solve3(A,by);return x&&y?x.map((v,i)=>[v,y[i]]):null}
const at=(m,c,r)=>[m[0][0]+c*m[1][0]+r*m[2][0],m[0][1]+c*m[1][1]+r*m[2][1]];
// Seed the lattice from independently recognized digit locations and a horizontal
// same-digit pair, then vertical different-digit pairs. No ring association.
export function reconstruct(glyphs,w,h,{maxSeeds=25000,consensus=false}={}){
 if(!Array.isArray(glyphs)||glyphs.length>240||glyphs.length<8)return {status:'unresolved',reason:'insufficient-glyphs'};
 const g=glyphs.filter(q=>q.length>=9&&q.every(Number.isFinite)&&q[4]>=0&&q[4]<=9&&q[5]<2.2&&q[6]>.025);
 if(g.length<8)return {status:'unresolved',reason:'insufficient-classified-glyphs'};
 const H=med(g.map(q=>q[3])),horizontal=[],vertical=[];
 for(const a of g)for(const b of g){
  const dx=b[0]-a[0],dy=b[1]-a[1],dr=b[4]-a[4];
  if(a[4]===b[4]&&dx>H*.8&&Math.abs(dy)<.25*dx)for(let k=1;k<=3;k++){const u=[dx/k,dy/k];if(u[0]>=H*.95&&u[0]<=H*4.0&&u[0]*3<w*.99)horizontal.push(u)}
  if(dr>=1&&dy>H*.85*dr&&dy<H*3.6*dr&&Math.abs(dx)<.23*dy)vertical.push([dx/dr,dy/dr]);
 }
 function cluster(a){const m=new Map();for(const p of a){const key=p.map(v=>Math.round(v/Math.max(1,H*.13))).join(',');const q=m.get(key)??[];q.push(p);m.set(key,q)}return [...m.values()].sort((a,b)=>b.length-a.length).slice(0,5).map(q=>[med(q.map(p=>p[0])),med(q.map(p=>p[1]))])}
 const us=cluster(horizontal),vs=cluster(vertical);
 if(!us.length||!vs.length)return {status:'unresolved',reason:'no-semantic-pitch'};
 // The HOG model still seeds geometry. CNN evidence only resolves lower-margin HOG disagreements.
 const label=(q,i)=>q[4]===i || (consensus && q[7]===i && q[8]>0 && q[6]<.40);
 const by=Array.from({length:10},(_,i)=>g.filter(q=>label(q,i)));
 function evaluate(m){
  const scale=Math.min(norm(m[1]),norm(m[2])),tol=scale*.29,matches=[],wrong=[],used=new Set();
  if(scale<2||cells.some(([c,r])=>{const p=at(m,c,r);return p[0]<0||p[1]<0||p[0]>=w||p[1]>=h}))return null;
  for(const [i,[c,r]] of cells.entries()){
   const p=at(m,c,r);let best=null,bd=tol;
   for(const q of by[r]){const d=distance(p,q);if(d<bd&&!used.has(q)){bd=d;best=q}}
   if(best){matches.push([i,best,bd]);used.add(best)}
   else {const q=g.find(z=>!label(z,r)&&distance(p,z)<scale*.22&&z[6]>.09);if(q)wrong.push(i)}
  }
  const rows=new Set(matches.map(([i])=>Math.floor(i/4))).size,cols=new Set(matches.map(([i])=>i%4)).size;
  const primary=matches.filter(([i,q])=>q[4]===Math.floor(i/4)).length;
 const score=matches.length-1.6*wrong.length-.5*matches.reduce((n,z)=>n+z[2]/tol,0)-(matches.length-primary)*.35;
  return {m,matches,wrong,rows,cols,score,scale,primary};
 }
 const seen=new Set(),hyp=[];let seeds=0;
 for(const u of us)for(const v of vs)for(const a of g)for(let c=0;c<4;c++){
  if(++seeds>maxSeeds)return {status:'unresolved',reason:'search-budget'};
  let m=[[a[0]-c*u[0]-a[4]*v[0],a[1]-c*u[1]-a[4]*v[1]],u,v];
  const k=m.flat().map(x=>Math.round(x/Math.max(1,H*.12))).join(',');if(seen.has(k))continue;seen.add(k);
  let z=evaluate(m);if(!z||z.matches.length<12)continue;
  for(let i=0;i<2;i++){const q=fit(z.matches);if(!q)break;const zz=evaluate(q);if(!zz||zz.score<z.score-1)break;z=zz}
  if(z.matches.length>=24&&z.rows>=8&&z.cols===4&&z.wrong.length<=2&&(!consensus||(z.matches.length>=29&&z.primary>=24&&[0,1,2,3].every(c=>z.matches.filter(([i])=>i%4===c).length>=6))))hyp.push(z);
 }
 hyp.sort((a,b)=>b.score-a.score);const best=hyp[0];if(!best)return {status:'unresolved',reason:'insufficient-consistent-sequences',glyphs:g.length,seeds};
 const rival=hyp.find(q=>q.score>=best.score-2&&cells.some(([c,r])=>distance(at(q.m,c,r),at(best.m,c,r))>best.scale*.35));
 if(rival)return {status:'unresolved',reason:'competing-lattices',glyphs:g.length,seeds};
 const extra=[-1,4].some(c=>Array.from({length:10},(_,r)=>by[r].some(q=>distance(at(best.m,c,r),q)<best.scale*.25)).filter(Boolean).length>=5);
 if(extra)return {status:'unresolved',reason:'extra-semantic-column'};
 const centers=cells.map(([c,r])=>at(best.m,c,r)),observed=new Set(best.matches.map(q=>q[0]));
 const residual=Math.sqrt(best.matches.reduce((n,q)=>n+q[2]**2,0)/best.matches.length);
 return {status:'provisional',centers,observed:centers.map((_,i)=>observed.has(i)),matched:best.matches.length,primaryMatched:best.primary,consensus,rows:best.rows,columns:best.cols,contradictions:best.wrong.length,residual,affine:best.m,pitch:[norm(best.m[1]),norm(best.m[2])],glyphs:g.length,seeds};
}
// Supplemental image evidence: test radius range around inferred centers and
// decimal candidates. Never invent a decimal or treat ink as a verified outline.
export function corroborate(im,w,h,grid){
 if(grid.status!=='provisional')return grid;
 const m=grid.affine,p=Math.min(...grid.pitch),sample=(x,y)=>x>=0&&y>=0&&x<w-1&&y<h-1?bilinear(im,w,h,x,y):NaN;
 function ring(x,y,r){const a=[];for(let i=0;i<24;i++){const t=i*Math.PI/12,dx=Math.cos(t),dy=Math.sin(t);const u=sample(x+1.30*r*dx,y+1.30*r*dy),v=sample(x+r*dx,y+r*dy);if(Number.isFinite(u)&&Number.isFinite(v))a.push((u-v)/255)}return a.length===24?med(a):NaN}
 const scores=[.29,.34,.39,.44].map(k=>({r:k*p,score:med(grid.centers.map(([x,y])=>ring(x,y,k*p)))})).sort((a,b)=>b.score-a.score),radius=scores[0].r;
 const rings=grid.centers.map(([x,y])=>ring(x,y,radius));
 const decimals=[1,2].map(c=>{let best=null;for(const rr of [-.65,-.8,-.95,-1.1,-1.25]){const [x,y]=at(m,c,rr),s=ring(x,y,radius);const dot=(sample(x+radius*.5,y)-sample(x,y))/255;if(Number.isFinite(s)&&Number.isFinite(dot)&&s>.09&&dot>.10&&(!best||s+dot>best.score))best={x,y,radius,score:s+dot}}return best});
 // Header evidence is not evaluated here; geometry is only a review proposal.
 return {...grid,radius,ringsObserved:rings.filter(x=>x>.08).length,decimals,decimalSupported:decimals.every(Boolean),headerVerified:false,automaticAcceptance:false};
}
export function reconstructWithConsensus(glyphs,w,h){
 const strict=reconstruct(glyphs,w,h);
 // Never retry a competing lattice, extra column, missing pitch or exhausted search.
 return strict.reason==='insufficient-consistent-sequences'?reconstruct(glyphs,w,h,{consensus:true}):strict;
}
export function discoverSemantic(im,w,h,classify){return corroborate(im,w,h,reconstructWithConsensus(locateDigits(im,w,h,classify),w,h))}
