// Experimental fully native boxed-NR verifier. Approximate raster/contour front end;
// decisions must be checked independently against the frozen Python reference.
import {ellipseCandidates,rasterProposals} from './pixels.js';
import {fit,nearest,decide,withSearchBudget,SearchLimitError} from './geometry.js';
import {hog324} from './hog.js';import {sequenceEvidence} from './svm.js';
const W=170,H=310,UV=Array.from({length:40},(_,i)=>[i%4,(i/4)|0]),C=UV.map(([c,r])=>[35+32*c,88+20*r]);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,f)=>[a[0]*f,a[1]*f],norm=a=>Math.hypot(...a),avg=a=>a.reduce((s,z)=>s+z,0)/a.length;
function quantile(a,p){let b=Array.from(a).sort((x,y)=>x-y),k=(b.length-1)*p,i=Math.floor(k);return b[i]+(b[Math.min(i+1,b.length-1)]-b[i])*(k-i);}
function ink(a){let bg=quantile(a,.9);return Float32Array.from(a,z=>Math.max(0,Math.min(1,(bg-z)/Math.max(bg,50))));}
function reflect(x,n){while(x<0||x>=n)x=x<0?-x:2*n-2-x;return x;}
function bilinear(a,w,h,x,y,border=255,quantize=true){if(quantize){x=Math.round(x*32)/32;y=Math.round(y*32)/32;}let i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,v=0;for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){let u=i+dx,t=j+dy;v+=(u>=0&&u<w&&t>=0&&t<h?a[t*w+u]:border)*(dx?fx:1-fx)*(dy?fy:1-fy);}return v;}
function warp(a,w,h,o,u,v,ww=W,hh=H){const r=new Uint8Array(ww*hh);for(let y=0;y<hh;y++)for(let x=0;x<ww;x++)r[y*ww+x]=Math.max(0,Math.min(255,Math.round(bilinear(a,w,h,o[0]+u[0]*x+v[0]*y,o[1]+u[1]*x+v[1]*y))));return r;}
function frame(coef){const [o,u,v]=coef,B=[mul(u,1/32),mul(v,1/20)],offset=sub(sub(o,mul(B[0],35)),mul(B[1],88));return {B,offset,toSource:([x,y])=>add(offset,add(mul(B[0],x),mul(B[1],y)))};}
function morph(a,w,h,k,vertical,dilate){let out=new Float32Array(a.length),r=k>>1;for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=dilate?-Infinity:Infinity;for(let t=-r;t<k-r;t++){let xx=x+(vertical?0:t),yy=y+(vertical?t:0);if(xx<0||xx>=w||yy<0||yy>=h)continue;let z=a[yy*w+xx];v=dilate?Math.max(v,z):Math.min(v,z);}out[y*w+x]=v;}return out;}
const open=(a,w,h,k,v)=>morph(morph(a,w,h,k,v,false),w,h,k,v,true);
function header(a){let roi=a.slice(0,W*80),hor=open(roi,W,80,15,false),hs=Array.from({length:80},(_,i)=>avg(hor.subarray(i*W,(i+1)*W))),pairs=[];for(let t=3;t<=40;t++)for(let b=t+23;b<Math.min(t+53,79);b++)pairs.push([Math.min(hs[t],hs[b]),t,b]);pairs.sort((a,b)=>b[0]-a[0]||b[1]-a[1]||b[2]-a[2]);let sel=[];for(let [s,t,b] of pairs){if(sel.every(([,u,v])=>Math.abs(t-u)>3||Math.abs(b-v)>3))sel.push([s,t,b]);if(sel.length===4)break;}
 let best=[-1,0,0,0,0];for(let [s,t,b] of sel){let rr=b-t+1,vv=open(roi.slice(t*W,(b+1)*W),W,rr,Math.max(9,(b-t)>>1),true),v=new Float32Array(W);for(let x=0;x<W;x++){for(let y=0;y<rr;y++)v[x]+=vv[y*W+x]/rr;}let d=morph(v,W,1,5,false,true);for(let x=16;x<=60;x++)for(let dx=26;dx<=38;dx++)for(let half of [.38,.40,.43,.48,.50]){let es=[];for(let c=0;c<4;c++)for(let sign of [-1,1])es.push(Math.round(x+dx*c+sign*dx*half));if(Math.min(...es)<2||Math.max(...es)>=168)continue;let side=es.map(i=>d[i]),z=(.55*avg(side)+.30*Math.min(side[0],side[7])+.15*Math.min(...side))*Math.min(1,4*s);if(z>best[0])best=[z,x,dx,t,b];}}return best;}
function pitches(vals,lo,hi){let a=vals.filter(z=>z>=lo&&z<=hi),bins=[];for(let i=Math.trunc(lo);i<=Math.trunc(hi);i++)bins.push([i,a.reduce((s,z)=>s+Math.exp(-.5*((z-i)/1.3)**2),0)]);bins.sort((a,b)=>b[1]-a[1]);let ret=[];for(let [p] of bins){if(ret.every(z=>Math.abs(z-p)>1))ret.push(p);if(ret.length>=5)break;}return ret;}
function grid(im){let b=ellipseCandidates(im,W,H,true);if(b.length<10)return null;let [hs,, , ,bot]=header(ink(im)),xs=[],ys=[];for(let p of b)for(let q of b){let dx=Math.abs(p[0]-q[0]),dy=Math.abs(p[1]-q[1]);if(dy<4)xs.push(dx);if(dx<4)ys.push(dy);}let dxs=pitches(xs,W*.11,W*.30),dys=pitches(ys,H*.04,H*.10),best=null;
 for(let dx of dxs)for(let dy of dys){let P=UV.map(([c,r])=>[c*dx,r*dy]);for(let z of b)for(let q of P){let o=sub(z,q);if(o[0]<5||o[1]<dy*2.5||o[0]+3*dx>=W-5||o[1]+9*dy>=H-5)continue;let score=0,rad=.12*Math.min(dx,dy);for(let a of P){let [d]=nearest(add(o,a),b);score+=Math.exp(-.5*(d/rad)**2);}if(hs>.07)score-=8*Math.max(0,Math.abs((o[1]-bot)/dy-1.65)-.30);if(!best||score>best.score)best={score,o,dx,dy};}}
 if(!best)return null;let {o,dx,dy}=best,p=UV.map(([c,r])=>add(o,[c*dx,r*dy])),coef;for(let t=0;t<3;t++){let near=p.map(z=>nearest(z,b)),ids=near.flatMap(([d],i)=>d<.25*Math.min(dx,dy)?[i]:[]);if(ids.length<12||new Set(ids.map(i=>near[i][1])).size!==ids.length)return null;coef=fit(ids.map(i=>b[near[i][1]].slice(0,2)),ids);if(!coef)return null;p=UV.map(([c,r])=>add(coef[0],add(mul(coef[1],c),mul(coef[2],r))));}let near=p.map(z=>nearest(z,b)),ids=near.flatMap(([d],i)=>d<.20*Math.min(dx,dy)?[i]:[]);if(ids.length<12||new Set(ids.map(i=>near[i][1])).size!==ids.length)return null;let shape=[quantile(ids.map(i=>b[near[i][1]][2]),.5),quantile(ids.map(i=>b[near[i][1]][3]),.5)];return {coef,shape,support:ids.length};}
function scoreFactory(a,rx,ry){let sectors=Array.from({length:8},()=>[]),inner=[],outer=[],r=Math.ceil(Math.max(rx,ry)*1.6);for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){let D=Math.hypot(x/rx,y/ry);if(D>=.82&&D<=1.08){let ang=Math.atan2(y/ry,x/rx),i=Math.floor((ang+Math.PI)/(Math.PI/4));if(i>=0&&i<8)sectors[i].push([x,y]);}if(D>.60&&D<.77)inner.push([x,y]);if(D>1.14&&D<1.38)outer.push([x,y]);}return (cx,cy)=>{function f(offsets){let z=0;for(let [x,y] of offsets)z+=a[reflect(cy+y,H)*W+reflect(cx+x,W)];return z/Math.max(1,offsets.length);}let base=.5*(f(inner)+f(outer)),s=sectors.map(f);return Math.max(0,.65*(avg(s)-base)+.35*(s.sort((a,b)=>a-b)[1]-base));};}
function localMax(score,x,y,r){let best=[x,y,-Infinity];for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){let z=score(x+dx,y+dy);if(z>best[2])best=[x+dx,y+dy,z];}return best;}
function patch(im,x,y,rx,ry){return warp(im,W,H,[x-11*rx/7.5,y-11*ry/7.5],[rx/7.5,0],[0,ry/7.5],23,23);}
function dotEvidence(im,x,y,r){let p=ink(patch(im,x,y,...r)),a=[],b=[];for(let i=0;i<529;i++){let d=Math.hypot(i%23-11,Math.floor(i/23)-11);if(d<=1.8)a.push(p[i]);if(d>2.5&&d<5)b.push(p[i]);}return avg(a)-avg(b);}
function glyph(im,x,y,r){let p=patch(im,x,y,...r),rad=Array.from({length:529},(_,i)=>Math.hypot(i%23-11,Math.floor(i/23)-11)),bg=quantile(Array.from(p).filter((_,i)=>rad[i]<=6),.9),a=Float32Array.from(p,(z,i)=>rad[i]>6.1?0:Math.max(0,Math.min(1,(bg-z)/Math.max(bg,50))));let non=Array.from(a).filter(z=>z>0);if(!non.length)return new Uint8Array(576);let peak=quantile(non,.9);if(peak<.025)return new Uint8Array(576);a=Float32Array.from(a,z=>Math.max(0,Math.min(1,z/peak)));let x0=23,y0=23,x1=-1,y1=-1;for(let i=0;i<529;i++)if(a[i]>.30){let xx=i%23,yy=(i/23)|0;x0=Math.min(x0,xx);x1=Math.max(x1,xx);y0=Math.min(y0,yy);y1=Math.max(y1,yy);}if(x1<0)return new Uint8Array(576);let ww=x1-x0+1,hh=y1-y0+1,scale=Math.min(20/ww,20/hh),nw=Math.max(1,Math.round(ww*scale)),nh=Math.max(1,Math.round(hh*scale)),out=new Uint8Array(576),ox=(24-nw)>>1,oy=(24-nh)>>1;for(let j=0;j<nh;j++)for(let i=0;i<nw;i++){let xx=x0+Math.max(0,Math.min(ww-1,(i+.5)*ww/nw-.5)),yy=y0+Math.max(0,Math.min(hh-1,(j+.5)*hh/nh-.5));out[(j+oy)*24+i+ox]=Math.max(0,Math.min(255,Math.trunc(bilinear(a,23,23,xx,yy,0,false)*255)));}return out;}
export function verifyCrop(im,svm){let g=grid(im);if(!g)return {status:'no_lattice',decision:'review',centers:null,decimal_centers:null};let f=frame(g.coef),image=warp(im,W,H,f.offset,...f.B),a=ink(image),r=g.shape.map((z,i)=>z/norm(f.B[i]));if(r.some(z=>!Number.isFinite(z)||z<1||z>20))return {status:'invalid_shape',decision:'review',centers:null,decimal_centers:null};let candidates=[.82,.94,1.06].map(s=>{let shape=r.map(z=>Math.max(2,z*s)),score=scoreFactory(a,...shape);return {shape,score,rank:avg(C.map(p=>score(...p)))};}).sort((a,b)=>b.rank-a.rank);let {shape,score}=candidates[0],P=C.map(([x,y])=>localMax(score,x,y,3)),v=P.map(z=>z[2]),med=Math.max(.001,quantile(v,.5)),[hs,bx,bdx,,bot]=header(a),axes=Math.max(...[0,1,2,3].map(i=>Math.abs(bx+bdx*i-(35+32*i))/32));let dec=[0,1,2,3].map(c=>[35+c*32,68]),all=[.65,.82,1,1.18].map(s=>{let rr=shape.map(z=>Math.max(2,z*s)),sc=scoreFactory(a,...rr);return dec.map(([x,y])=>{let q=localMax(sc,x,y,4);return [...q,dotEvidence(image,q[0],q[1],rr)];});}),D=dec.map((_,i)=>all.map(z=>z[i]).sort((a,b)=>b[2]-a[2])[0]),inner=Math.min(D[1][2],D[2][2]),outer=Math.max(D[0][2],D[3][2]),dot=Math.min(D[1][3],D[2][3]),p=P.map(([x,y])=>svm.predictProba(hog324(glyph(image,x,y,shape)))),z={status:'mapped',support:g.support,shape,sourceShape:shape.map((radius,i)=>radius*norm(f.B[i])),row:Math.min(...Array.from({length:10},(_,i)=>avg(v.slice(i*4,i*4+4))))/med,col:Math.min(...[0,1,2,3].map(i=>avg(v.filter((_,j)=>j%4===i))))/med,ring:med,header:hs,axes,header_gap:(88-bot)/20,inner,outer,outer_ratio:outer/Math.max(inner,.001),dot,...sequenceEvidence(p),centers:P.map(p=>f.toSource(p)),decimal_centers:D.slice(1,3).map(p=>f.toSource(p))};return {...z,decision:decide(z)};}
// Association is measured in the original raster, independently of the verifier's local ring maxima.
function observedOutlines(centers, decimals, shape, pitch, outlines) {
  if (!centers || !decimals || !shape) return false;
  const comparable = outlines.filter((outline) => shape.every((radius, axis) =>
    outline[axis + 2] >= .52 * radius && outline[axis + 2] <= 1.85 * radius));
  const matches = [...centers, ...decimals].map((point) => nearest(point, comparable));
  return matches.every(([distance]) => distance < .23 * pitch) &&
    new Set(matches.map(([, index]) => index)).size === matches.length;
}

function discover(im, w, h, svm, referenceWidth) {
  const extracted = rasterProposals(im, w, h, referenceWidth);
  const proposals = extracted.proposals.map((proposal) => {
    const f = frame(proposal.coef);
    const crop = warp(im, w, h, f.offset, ...f.B);
    const evidence = verifyCrop(crop, svm);
    const centers = evidence.centers?.map(f.toSource);
    const decimals = evidence.decimal_centers?.map(f.toSource);
    const rasterShape = evidence.sourceShape?.map((radius, i) => radius * norm(f.B[i]));
    const pitch = Math.min(norm(proposal.coef[1]), norm(proposal.coef[2]));
    const completeOutlines = observedOutlines(centers, decimals, rasterShape, pitch, extracted.outlines);
    return { path: proposal.path, decision: evidence.decision, centers, decimals, rasterShape, completeOutlines, evidence, frameCenters: centers ? undefined : C.map(f.toSource) };
  });
  return { status: 'ok', headers: extracted.headers.length, blobs: extracted.blobs, proposals };
}

export function discoverNative(im,w,h,svm,{maxChecks=180000000,referenceWidth}={}){
 try{return withSearchBudget(()=>discover(im,w,h,svm,referenceWidth),maxChecks);}catch(e){if(!(e instanceof SearchLimitError))throw e;return {status:'review',reason:e.message,headers:0,blobs:0,proposals:[]};}
}

// Dense pages can exhaust the whole-page search budget. Keep the original
// page scale, and retry in overlapping strips with separate bounded searches.
export function discoverPageNumerical(im, width, height, svm) {
  const referenceWidth = Math.min(width, height);
  const whole = discoverNative(im, width, height, svm, { referenceWidth });
  if (whole.status === 'ok') return whole;
  const stripHeight = Math.round(referenceWidth * .52);
  const stride = Math.round(stripHeight / 2);
  const strips = [];
  for (let y = 0; y < height; y += stride) {
    const top = Math.min(y, height - stripHeight);
    const bottom = top + stripHeight;
    const result = discoverNative(im.subarray(top * width, bottom * width), width, stripHeight, svm, { referenceWidth });
    strips.push({ top, bottom, result });
    if (bottom === height) break;
  }
  const usable = strips.filter(({ result }) => result.status === 'ok');
  if (!usable.length) return whole;
  const proposals = [];
  for (const { top, bottom, result } of usable) {
    for (const proposal of result.proposals) {
      if (proposal.centers?.length !== 40 || proposal.decimals?.length !== 2) continue;
      const points = [...proposal.centers, ...proposal.decimals];
      const pitch = Math.abs(proposal.centers[4][1] - proposal.centers[0][1]);
      // Internal strip boundaries must leave room for the header and last row.
      if (top && Math.min(...points.map(p => p[1])) < 2 * pitch ||
          bottom < height && Math.max(...points.map(p => p[1])) > stripHeight - pitch) continue;
      const centers = proposal.centers.map(([x, y]) => [x, y + top]);
      const decimals = proposal.decimals.map(([x, y]) => [x, y + top]);
      const duplicate = proposals.findIndex(p => centers.every(([x, y], i) =>
        Math.hypot(x - p.centers[i][0], y - p.centers[i][1]) <= pitch / 4));
      const mapped = { ...proposal, centers, decimals };
      if (duplicate < 0) proposals.push(mapped);
      else if (!proposals[duplicate].completeOutlines && mapped.completeOutlines) proposals[duplicate] = mapped;
    }
  }
  return {
    status: 'ok', proposals, search: 'overlapping-strips', incomplete: usable.length !== strips.length,
    headers: usable.reduce((sum, { result }) => sum + result.headers, 0),
    blobs: usable.reduce((sum, { result }) => sum + result.blobs, 0),
  };
}
