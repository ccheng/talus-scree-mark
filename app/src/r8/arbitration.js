// R8a/d/g browser-native lattice pool and feature vector. All inputs are
// measured physical observations. No expected counts, keys, oracle or intent.
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:0;
const max=a=>a.length?Math.max(...a):0;
const std=a=>Math.sqrt(mean(a.map(x=>(x-mean(a))**2)));
const median=a=>{const x=[...a].sort((a,b)=>a-b);return x.length?(x[(x.length-1)>>1]+x[x.length>>1])/2:0;};
const stat=a=>[mean(a),std(a),max(a)];
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const range=n=>Array.from({length:n},(_,i)=>i);
const clusters=(a,tol=2.5)=>{const out=[];for(const v of [...a].sort((x,y)=>x-y)){const last=out.at(-1);if(!last||Math.abs(v-mean(last))>tol)out.push([v]);else last.push(v);}return out.map(mean);};
const spacing=(a,prior)=>{const ds=a.slice(1).map((v,i)=>v-a[i]).filter(x=>x>4&&x<40);const m=ds.length?median(ds):prior;return [m,ds.length?median(ds.map(x=>Math.abs(x-m))):0];};
const isDigit=g=>/^[0-9]$/.test(String(g[4]));
const isLetter=g=>/^[A-E]$/.test(String(g[4]));
const glyphConf=g=>clamp(g[6]/.5,0,1);
function index(points){
 const bins=new Map(),side=16,key=(x,y)=>x+','+y;
 for(const [i,q] of points.entries()){const k=key(Math.floor(q[0]/side),Math.floor(q[1]/side));if(!bins.has(k))bins.set(k,[]);bins.get(k).push(i);}
 function within(q,r){const a=[];for(let x=Math.floor((q[0]-r)/side);x<=Math.floor((q[0]+r)/side);x++)for(let y=Math.floor((q[1]-r)/side);y<=Math.floor((q[1]+r)/side);y++)for(const i of bins.get(key(x,y))??[])if(d(q,points[i])<=r)a.push(i);return a.sort((a,b)=>a-b);}
 function nearest(q,r){let best=null,bestD=r;for(const i of within(q,r)){const z=d(q,points[i]);if(best===null||z<bestD){best=i;bestD=z;}}return best===null?null:[best,bestD];}
 return {within,nearest};
}
function linksFor(a,tol,tree,xyz,radiusCheck=true){
 const near=a.map((p,i)=>{const z=tree.nearest(p,tol);return z?[i,z[0],z[1]]:null;}).filter(Boolean).sort((a,b)=>a[2]-b[2]||a[0]-b[0]),seen=new Set(),out=[];
 for(const [i,j,dist] of near)if(!seen.has(j)&&(!radiusCheck||xyz[j][2]/Math.max(a[i][2],.1)>=.38&&xyz[j][2]/Math.max(a[i][2],.1)<=1.9)){seen.add(j);out.push([i,j,dist]);}
 return out;
}
export function generateLattices(native,tokens,{maxCandidates=2500}={}){
 const xyz=tokens.map(t=>[t.x,t.y,t.radius]),tree=index(xyz),seen=new Set(),out=[];
 const obs=(a,t)=>linksFor(a,t,tree,xyz,false);
 function add(kind,points,origin,px,py){
  if(points.length<4)return;
  if(px===undefined){const xs=points.map(q=>q[0]).sort((a,b)=>a-b),dx=xs.slice(1).map((x,i)=>x-xs[i]).filter(v=>v>4);px=dx.length?median(dx):17;}
  if(py===undefined){const ys=points.map(q=>q[1]).sort((a,b)=>a-b),dy=ys.slice(1).map((y,i)=>y-ys[i]).filter(v=>v>4);py=dy.length?median(dy):px;}
  const tol=clamp(.19*Math.min(clamp(px,10,26),clamp(py,9,28)),1.8,2.9),ids=obs(points,tol).map(z=>z[1]).sort((a,b)=>a-b);
  if(ids.length<3)return;
  const key=kind+'/'+points.length+'/'+ids.join(',');
  if(seen.has(key))return;seen.add(key);out.push({kind,points,origin});
 }
 for(const g of native)add(g.kind,g.points,'native');
 for(const q of xyz){
  if(out.length>=maxCandidates)break;
  const h=[],v=[];
  for(const j of tree.within(q,29)){
   const dx=xyz[j][0]-q[0],dy=xyz[j][1]-q[1];
   if(dx>=10&&dx<=26&&Math.abs(dy)<=2.5)h.push([Math.abs(dy),dx]);
   if(dy>=9&&dy<=22&&Math.abs(dx)<=2.5)v.push([Math.abs(dx),dy]);
  }
  const pitches=a=>{const result=[];for(const [,x] of a.sort((a,b)=>a[0]-b[0]||a[1]-b[1]))if(!result.some(z=>Math.abs(x-z)<1.1))result.push(x);return result.slice(0,3);};
  const hp=pitches(h),vp=pitches(v);
  for(const px of hp){
   for(const n of [4,5]){const a=range(n).map(j=>[q[0]+j*px,q[1],q[2]]);if(obs(a,2.5).length===n)add(1,a,'lattice',px,px);}
   for(const py of vp){const a=range(10).flatMap(k=>range(4).map(j=>[q[0]+j*px,q[1]+k*py,q[2]]));if(obs(a,2.5).length<34)continue;const dec=[1,2].map(j=>[q[0]+j*px,q[1]-py,q[2]]);if(obs(dec,2.5).length===2)a.push(...dec);add(2,a,'lattice',px,py);}
  }
 }
 return out.slice(0,maxCandidates).filter(g=>g.origin==='lattice');
}
function lines(raster,x0,x1,y0,y1){
 const {pixels,width,height,scale}=raster;
 const l=Math.max(0,Math.trunc(x0*scale)),r=Math.min(width,Math.ceil(x1*scale)),t=Math.max(0,Math.trunc(y0*scale)),b=Math.min(height,Math.ceil(y1*scale));
 if(r-l<5||b-t<5)return Array(6).fill(0);
 const hist=new Uint32Array(256),h=new Float64Array(b-t),v=new Float64Array(r-l);let size=0;
 for(let y=t;y<b;y++)for(let x=l;x<r;x++){hist[pixels[y*width+x]]++;size++;}
 const kth=k=>{let sum=0;for(let i=0;i<256;i++){sum+=hist[i];if(sum>k)return i;}return 255;};
 const q=.85*(size-1),p=kth(Math.floor(q))+(q-Math.floor(q))*(kth(Math.ceil(q))-kth(Math.floor(q))),cut=Math.min(190,p-25);
 for(let y=t;y<b;y++)for(let x=l;x<r;x++)if(pixels[y*width+x]<cut){h[y-t]++;v[x-l]++;}
 const hr=Array.from(h,z=>z/(r-l)),vr=Array.from(v,z=>z/(b-t)),frac=(a,t)=>a.filter(z=>z>t).length/a.length;
 return [max(hr),max(vr),frac(hr,.55),frac(vr,.55),frac(hr,.8),frac(vr,.8)];
}
export function featurePool({nativeGroups=[],r4Groups=[],tokens,glyphObservations:obs,raster}){
 const xyz=tokens.map(t=>[t.x,t.y,t.radius]),tree=index(xyz),pool=[...nativeGroups.map(g=>({...g,origin:'native'})),...r4Groups.map(g=>({...g,origin:'r4'})),...generateLattices([...nativeGroups,...r4Groups],tokens)];
 const match=(a,t)=>linksFor(a,t,tree,xyz);
 const glyphAt=(x,y,r,kind)=>max(obs.filter(g=>Math.hypot(g[0]-x,g[1]-y)<=r&&(kind==='digit'?isDigit(g):isLetter(g))).map(glyphConf));
 const leftDigit=(x,y)=>max(obs.filter(g=>x-g[0]>=7&&x-g[0]<=32&&Math.abs(y-g[1])<=4.5&&isDigit(g)).map(glyphConf));
 function localPitch(a,axis,prior){
  const step=[];for(const q of a){const ds=tree.within(q,34).map(i=>xyz[i]).filter(v=>v[axis]-q[axis]>=9&&v[axis]-q[axis]<=33&&Math.abs(v[1-axis]-q[1-axis])<=2.5&&v[2]>=.65*q[2]&&v[2]<=1.55*q[2]).map(v=>v[axis]-q[axis]);if(ds.length)step.push(Math.min(...ds));}
  if(step.length<2)return [prior,0,0];const m=median(step);return [m,median(step.map(v=>Math.abs(v-m))),step.length/a.length];
 }
 for(const g of pool){
  const a=g.points;if(!a.length||a.some(p=>p.length!==3||!p.every(Number.isFinite)||p[2]<=0))throw Error('Invalid R8 candidate');
  const n=a.length,xs=clusters(a.map(p=>p[0])),ys=clusters(a.map(p=>p[1])),[px,pxerr]=spacing(xs,17.25),[py,pyerr]=spacing(ys,18),[lpx,ex,cx]=localPitch(a,0,px),[lpy,ey,cy]=localPitch(a,1,py),tol=clamp(.19*Math.min(lpx,lpy),1.8,3),links=match(a,tol),ids=links.map(z=>z[1]),ring=ids.map(i=>xyz[i]),radius=median(a.map(p=>p[2])),support=ids.length/n,rows=ys.map(y=>a.filter(p=>Math.abs(p[1]-y)<=2.5).length),cols=xs.map(x=>a.filter(p=>Math.abs(p[0]-x)<=2.5).length),shape=g.kind===1&&[4,5].includes(n)&&ys.length===1||g.kind===2&&[40,42].includes(n)&&xs.length===4&&[10,11].includes(ys.length);
  const x0=Math.min(...a.map(p=>p[0])),x1=max(a.map(p=>p[0])),y0=Math.min(...a.map(p=>p[1])),y1=max(a.map(p=>p[1]));
  const geom=[n/42,xs.length/5,ys.length/11,+shape,support,(x1-x0)/100,(y1-y0)/150,radius/6,std(a.map(p=>p[2]))/Math.max(radius,.1),px/24,py/24,pxerr/px,pyerr/py,lpx/24,lpy/24,ex/lpx,ey/lpy,cx,cy,...stat(rows),...stat(cols),...stat(links.map(z=>z[2]/Math.max(radius,.1))),...stat(ids.map(i=>tokens[i].features[3])),...stat(ids.map(i=>tokens[i].features[4])),...stat(ids.map(i=>tokens[i].features[6]))];
  for(const [ux,uy] of [[lpx,0],[-lpx,0],[0,lpy],[0,-lpy]])for(const horizon of [3,6]){
   if(!ids.length){geom.push(0,0,0,0,0);continue;}
   const runs=[],gaps=[],hits=[],externals=[];
   for(const [i,q] of ring.entries()){
    let run=0,gap=0,miss=0,hit=0,external=0;const seen=new Set();
    for(let k=1;k<=horizon;k++){
     const z=tree.nearest([q[0]+ux*k,q[1]+uy*k],tol),j=z?.[0],ok=z&&j!==ids[i]&&!seen.has(j)&&xyz[j][2]>=.65*q[2]&&xyz[j][2]<=1.55*q[2];
     if(ok){seen.add(j);hit++;if(!miss)run++;if(miss<=1)gap++;if(!ids.includes(j))external++;}else miss++;
    }
    runs.push(run);gaps.push(gap);hits.push(hit);externals.push(external);
   }
   geom.push(mean(runs)/horizon,max(runs)/horizon,mean(gaps)/horizon,mean(hits)/horizon,mean(externals)/horizon);
  }
  const insideD=a.map(([x,y,r])=>glyphAt(x,y,Math.max(2.2,.8*r),'digit')),insideL=a.map(([x,y,r])=>glyphAt(x,y,Math.max(2.2,.8*r),'letter')),left=ys.map(y=>leftDigit(x0,y)),top=xs.map(x=>max(obs.filter(g=>Math.abs(g[0]-x)<=4&&y0-g[1]>=8&&y0-g[1]<=35&&isLetter(g)).map(glyphConf)));
  const peers=[],peerLeft=[];
  for(const delta of [-2*lpy,-lpy,lpy,2*lpy]){peers.push(match(xs.map(x=>[x,y0+delta,radius]),tol).length/Math.max(1,xs.length));peerLeft.push(leftDigit(x0,y0+delta));}
  const context=[...stat(insideD),...stat(insideL),...stat(left),...stat(top),...stat(peers),...stat(peerLeft),...lines(raster,x0-lpx*.55,x1+lpx*.55,y0-64,y0-5),...lines(raster,x0-lpx*.55,x1+lpx*.55,y0-32,y0-5),...lines(raster,x0-34,x0-5,y0-5,y1+5)];
  if(geom.length!==77||context.length!==36||[...geom,...context].some(x=>!Number.isFinite(x)))throw Error('R8 feature schema mismatch');
  Object.assign(g,{geom,context,eligible:shape,support,ids});
 }
 return pool;
}
export function affineScore(vector,affine){if(vector.length!==affine.w.length||!Number.isFinite(affine.b)||vector.some(x=>!Number.isFinite(x)))throw Error('R8 invalid affine input');return vector.reduce((s,x,i)=>s+x*affine.w[i],affine.b);}
export function candidateConflict(a,b){
 const x=a.points,y=b.points,pad=Math.max(2.7,.65*(max(x.map(q=>q[2]))+max(y.map(q=>q[2]))));
 for(let k=0;k<2;k++)if(max(x.map(q=>q[k]))+pad<Math.min(...y.map(q=>q[k]))||max(y.map(q=>q[k]))+pad<Math.min(...x.map(q=>q[k])))return false;
 return x.some(p=>y.some(q=>d(p,q)<Math.max(2.7,.65*(p[2]+q[2]))));
}
// Exact independent set on each connected component, with deterministic
// node budget. An exhausted search is not an optimal result; callers abstain.
export function selectPool(pool,model,{budget=250000}={}){
 const weights=pool.map(g=>{const z=affineScore([...g.geom,...g.context],model.affine[g.kind]);return g.eligible&&z>=model.threshold[g.kind]?(z-model.threshold[g.kind])/model.scale[g.kind]+.05:0;});
 const active=range(pool.length).filter(i=>weights[i]>0),adj=new Map(active.map(i=>[i,new Set()]));
 for(let j=0;j<active.length;j++)for(let k=0;k<j;k++){const a=active[j],b=active[k];if(candidateConflict(pool[a],pool[b])){adj.get(a).add(b);adj.get(b).add(a);}}
 const visited=new Set(),selected=[];let nodes=0,exhausted=false;
 for(const i of active){if(visited.has(i))continue;const component=[],stack=[i];visited.add(i);while(stack.length){const j=stack.pop();component.push(j);for(const k of adj.get(j))if(!visited.has(k)){visited.add(k);stack.push(k);}}
  let best=[],score=-1;
  function solve(left,chosen,total){
   if(++nodes>budget){exhausted=true;return;}
   if(total+left.reduce((s,i)=>s+weights[i],0)<score-1e-10)return;
   if(!left.length){if(total>score+1e-10){score=total;best=chosen;}return;}
   const i=left.reduce((best,j)=>adj.get(j).size>adj.get(best).size?j:best,left[0]),rest=left.filter(j=>j!==i);
   solve(rest.filter(j=>!adj.get(i).has(j)),[...chosen,i],total+weights[i]);if(!exhausted)solve(rest,chosen,total);
  }
  solve(component.sort((a,b)=>a-b),[],0);if(exhausted)return {optimal:false,reason:'search-budget',nodes,selected:[],weights};selected.push(...best);
 }
 return {optimal:true,nodes,selected:selected.sort((a,b)=>a-b).map(i=>pool[i]),indices:selected.sort((a,b)=>a-b),weights};
}
