// NR-AR candidate: region-local ring lattice, independent of glyph recognition.
// Pixel coordinates; grayscale Uint8Array, dark print on light background.
// All output is REVIEW ONLY; never override semantic locks or authorize grading.
const angles=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function recoverExtendedLattice(im,w,h,b,{prior=null}={}){
 const {x,y,width:W,height:H}=b;
 if(![w,h,x,y,W,H].every(Number.isInteger)||w<1||h<1||im.length!==w*h||x<0||y<0||W<20||H<50||x+W>w||y+H>h||W*H>350000)return {status:'unresolved',reason:'invalid-region'};
 const anchors=Array.isArray(prior?.anchors)&&prior.anchors.length===4&&prior.anchors.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite))?prior.anchors:null;
 const guided=anchors&&[(anchors[1][0]-anchors[0][0])/3,(anchors[2][1]-anchors[0][1])/9].every(v=>v>=3);
 const q0=guided?[anchors[0][0],anchors[0][1],(anchors[1][0]-anchors[0][0])/3,(anchors[2][1]-anchors[0][1])/9,(anchors[2][0]-anchors[0][0])/9,(anchors[1][1]-anchors[0][1])/3]:null;
 const p=q0?Math.min(q0[2],q0[3]):Math.min(W/4,H/10), rad=[.15,.18,.22,.29,.36,.43,.50].map(k=>Math.max(1.4,k*p));
 const at=(a,b)=>{const i=Math.floor(a),j=Math.floor(b);if(i<0||j<0||i+1>=w||j+1>=h)return NaN;const u=a-i,v=b-j;return (1-v)*((1-u)*im[j*w+i]+u*im[j*w+i+1])+v*((1-u)*im[(j+1)*w+i]+u*im[(j+1)*w+i+1])};
 function ring(a,b,r){let sum=0,hit=0;for(const [u,v] of angles){const z=at(a+1.32*r*u,b+1.32*r*v),rim=Math.min(at(a+.87*r*u,b+.87*r*v),at(a+r*u,b+r*v),at(a+1.10*r*u,b+1.10*r*v));if(!Number.isFinite(z-rim))return 0;const d=z-rim;sum+=clamp(d,0,100);if(d>14)hit++;}return sum/1600*(hit/16)**1.5;}
 const M=new Float32Array(W*H),R=new Float32Array(W*H),D=new Float32Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){for(const r of rad){const s=ring(x+i,y+j,r);if(s>M[j*W+i]){M[j*W+i]=s;R[j*W+i]=r}}for(const f of [.10,.13,.18,.23,.28])D[j*W+i]=Math.max(D[j*W+i],ring(x+i,y+j,Math.max(1.2,f*p)));}
 function site(a,b,map=M){const i=Math.round(a-x),j=Math.round(b-y);return i>=0&&j>=0&&i<W&&j<H?map[j*W+i]:0}
 function coords(q,c,r){return [q[0]+c*q[2]+r*q[4],q[1]+r*q[3]+c*q[5]]}
 function decimalContrast(q){let best=0;for(const r of [-1.5,-1.25,-1,-.75]){const v=[0,1,2,3].map(c=>{let s=0;for(const off of [-.1,0,.1])s=Math.max(s,site(...coords(q,c+off,r),D));return s;});best=Math.max(best,Math.min(v[1],v[2])-.65*Math.max(v[0],v[3]));}return best;}
 function assess(q,full=false){const [a,b,dx,dy,sx,sy]=q;if(dx<3||dy<3||Math.abs(sx)>.18*dy||Math.abs(sy)>.20*dx)return null;const P=Array.from({length:40},(_,i)=>coords(q,i%4,Math.floor(i/4)));if(P.some(([a,b])=>a<x+1||a>=x+W-1||b<y+1||b>=y+H-1))return null;
 const v=P.map(([a,b])=>site(a,b)),rows=Array.from({length:10},(_,r)=>mean(v.slice(r*4,r*4+4))),cols=Array.from({length:4},(_,c)=>mean(v.filter((_,i)=>i%4===c)));const dec=decimalContrast(q),score=.60*mean(v)+.12*Math.min(...rows.slice(1))+.08*Math.min(...cols)+.20*dec;return full?{score,P,v,rows,cols,dec}:score;}
 // Anchor error is a soft preference among supported modes, not an acceptance gate.
 function objective(q,score){if(!q0)return score;const sites=[coords(q,0,0),coords(q,3,0),coords(q,0,9),coords(q,1,-1)];const residual=mean(sites.map((a,i)=>Math.hypot(a[0]-anchors[i][0],a[1]-anchors[i][1])/p));return score-.018*Math.min(3,residual);}
 const step=Math.max(1,Math.round(p/8)),pitchStep=Math.max(.5,p/20),seeds=[];
 function add(q){const evidence=assess(q);if(evidence===null)return;const score=objective(q,evidence);seeds.push({q,score});seeds.sort((a,b)=>b.score-a.score);if(seeds.length>35)seeds.pop()}
 // The prior is only a search seed, not authority; global search is still performed.
 if(prior&&Array.isArray(prior.normalized)&&prior.normalized.length===6&&prior.normalized.every(Number.isFinite)){const n=prior.normalized;add([x+n[0]*W,y+n[1]*H,n[2]*W,n[3]*H,n[4]*W,n[5]*H]);}
 // Jointly search translation, pitch and skew around approximate anchors.
 if(q0){
  const [a,b,dx,dy,sx,sy]=q0;
  for(const u of [-.65,-.325,0,.325,.65])for(const v of [-.65,-.325,0,.325,.65])
   for(const f of [.82,.91,1,1.09,1.18])for(const g of [.9,.95,1,1.05,1.1])
    for(const k of [0,1])add([a+u*p,b+v*p,dx*f,dy*g,k?sx:0,k?sy:0]);
 }
 for(let dx=W*.17;dx<=W*.30;dx+=pitchStep)for(let dy=H*.055;dy<=H*.105;dy+=pitchStep){if(dx<3||dy<3)continue;for(let a=x+W*.04;a<=x+W*.33&&a+3*dx<x+W-1;a+=step)for(let b=y+H*.025;b<=y+H*.49&&b+9*dy<y+H-1;b+=step)add([a,b,dx,dy,0,0]);}
 // Projection seeds make the search less dependent on how tightly the teacher
 // drew the box. Squared evidence emphasizes repeated ring centres over text.
 function axisSeeds(n,count,vertical){
  const profile=Array(n).fill(0);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++)profile[vertical?j:i]+=M[j*W+i]**2;
  const best=[];
  const minPitch=Math.max(3,n/(count+6)),maxPitch=(n-3)/(count-1);
  for(let pitch=minPitch;pitch<=maxPitch;pitch+=Math.max(.5,pitchStep)){
   for(let start=1;start+(count-1)*pitch<n-1;start+=Math.max(1,step)){
    const values=Array.from({length:count},(_,i)=>profile[Math.round(start+i*pitch)]??0);
    const score=.8*mean(values)+.2*Math.min(...values);
    best.push({start,pitch,score});best.sort((a,b)=>b.score-a.score);if(best.length>20)best.pop();
   }
  }
  return best;
 }
 for(const X of axisSeeds(W,4,false))for(const Y of axisSeeds(H,10,true))add([x+X.start,y+Y.start,X.pitch,Y.pitch,0,0]);
 if(!seeds.length)return {status:'unresolved',reason:'no-feasible-lattice'};
 // Coordinate search with affine skew, then separate competing geometric modes.
 const refined=seeds.map(({q,score})=>{q=[...q];for(const k of [1,.5,.25])for(let pass=0;pass<5;pass++){let changed=false;for(let d=0;d<6;d++)for(const sign of [-1,1]){const t=[...q];t[d]+=sign*k*(d<2?step:pitchStep);const raw=assess(t),s=raw===null?null:objective(t,raw);if(s!==null&&s>score+1e-7){q=t;score=s;changed=true}}if(!changed)break;}return {q,score}}).sort((a,b)=>b.score-a.score);
 const best=refined[0],a=assess(best.q,true),[ox,oy,dx,dy,sx,sy]=best.q,minimum=.065;
 const strong=a.v.filter(v=>v>=minimum).length, minRow=Math.min(...a.rows.slice(1)),minCol=Math.min(...a.cols);
 const other=refined.find(t=>mean(a.P.map(([a,b],i)=>Math.hypot(a-coords(t.q,i%4,Math.floor(i/4))[0],b-coords(t.q,i%4,Math.floor(i/4))[1])))>.32*Math.min(dx,dy));
 if(a.score<.12||strong<30||minRow<.065||minCol<.085||a.dec<.06)return {status:'unresolved',reason:'weak-lattice-or-decimal-pair',score:a.score,strong,minRow,minCol,decimalContrast:a.dec};
 const tail=[0,1,2,3].map(c=>{const [X,Y]=coords(best.q,c,10);return X>=x+2&&X<x+W-2&&Y>=y+2&&Y<y+H-2?site(X,Y):0});
 if(tail.every(v=>v>.14)&&mean(tail)>.65*mean(a.v.slice(4)))return {status:'unresolved',reason:'extra-digit-row',score:a.score};
 if(other&&assess(other.q)>a.score*.94)return {status:'unresolved',reason:'competing-lattices',score:a.score,alternative:other.score};
 const rawR=a.P.map(([a,b],i)=>R[Math.round(b-y)*W+Math.round(a-x)]),median=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)];
 const typical=median(rawR.slice(4)),zero=median(rawR.slice(0,4));
 const centers=a.P.map(([a,b],i)=>{let r=i<4?clamp(zero,.20*Math.min(dx,dy),.35*Math.min(dx,dy)):clamp(typical,.28*Math.min(dx,dy),.46*Math.min(dx,dy));let best={x:a,y:b,radius:r,evidence:ring(a,b,r),objective:ring(a,b,r)};const pitch=Math.min(dx,dy);for(let u=-.16;u<=.161;u+=.08)for(let v=-.20;v<=.201;v+=.10)for(const f of (i<4?[.24,.29,.34]:[r/pitch])){const X=a+u*pitch,Y=b+v*pitch,R=f*pitch,score=ring(X,Y,R),objective=score-.20*Math.hypot(u,v);if(objective>best.objective)best={x:X,y:Y,radius:R,evidence:score,objective};}delete best.objective;return {...best,symbol:String(Math.floor(i/4)),column:i%4,observed:false}});
 // Decimal searches use smaller rings and independent local evidence.
 const decimals=[1,2].map(c=>{let best=null;for(let row=-1.55;row<=-.55;row+=.075)for(let off=-.14;off<=.14;off+=.07)for(const f of [.14,.19,.24,.29,.34]){const [a,b]=coords(bestGrid(),c+off,row),r=f*Math.min(dx,dy);if(a-r<x||a+r>=x+W||b-r<y||b+r>=y+H)continue;const s=ring(a,b,r);if(!best||s>best.evidence)best={x:a,y:b,radius:r,symbol:'.',column:c,evidence:s,observed:false,row}}return best&&best.evidence>=.08?best:null;});
 function bestGrid(){return [ox,oy,dx,dy,sx,sy]}
 if(decimals.some(d=>!d)||Math.abs(decimals[0].row-decimals[1].row)>.30)return {status:'unresolved',reason:'decimal-pair-not-corroborated',score:a.score};
 // Separate visual ring estimate from conservative mapping radius.
 const all=[...centers,...decimals];for(const c of all){c.ringRadius=c.radius;const distance=Math.min(...all.filter(d=>d!==c).map(d=>Math.hypot(c.x-d.x,c.y-d.y)));c.radius=Math.min(c.radius,.46*distance,c.x-x,x+W-c.x,c.y-y,y+H-c.y);if(!Number.isFinite(c.radius)||c.radius<1)return {status:'unresolved',reason:'unsafe-bubble-spacing'};}
 const normalized=[(ox-x)/W,(oy-y)/H,dx/W,dy/H,sx/W,sy/H];
 return {status:'review-only',automaticAcceptance:false,centers,decimals,score:a.score,strong,minRow,minCol,decimalContrast:a.dec,normalized,affine:best.q,alternative:other?.score??null};
}

function recoverBaselineLattice(im,w,h,b,{prior=null}={}){
 const {x,y,width:W,height:H}=b;
 if(![w,h,x,y,W,H].every(Number.isInteger)||w<1||h<1||im.length!==w*h||x<0||y<0||W<20||H<50||x+W>w||y+H>h||W*H>350000)return {status:'unresolved',reason:'invalid-region'};
 const p=Math.min(W/4,H/10), rad=[.22,.29,.36,.43,.50].map(k=>Math.max(1.4,k*p));
 const at=(a,b)=>{const i=Math.floor(a),j=Math.floor(b);if(i<0||j<0||i+1>=w||j+1>=h)return NaN;const u=a-i,v=b-j;return (1-v)*((1-u)*im[j*w+i]+u*im[j*w+i+1])+v*((1-u)*im[(j+1)*w+i]+u*im[(j+1)*w+i+1])};
 function ring(a,b,r){let sum=0,hit=0;for(const [u,v] of angles){const z=at(a+1.32*r*u,b+1.32*r*v),rim=Math.min(at(a+.87*r*u,b+.87*r*v),at(a+r*u,b+r*v),at(a+1.10*r*u,b+1.10*r*v));if(!Number.isFinite(z-rim))return 0;const d=z-rim;sum+=clamp(d,0,100);if(d>14)hit++;}return sum/1600*(hit/16)**1.5;}
 const M=new Float32Array(W*H),R=new Float32Array(W*H),D=new Float32Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){for(const r of rad){const s=ring(x+i,y+j,r);if(s>M[j*W+i]){M[j*W+i]=s;R[j*W+i]=r}}for(const f of [.13,.18,.23,.28])D[j*W+i]=Math.max(D[j*W+i],ring(x+i,y+j,Math.max(1.2,f*p)));}
 function site(a,b,map=M){const i=Math.round(a-x),j=Math.round(b-y);return i>=0&&j>=0&&i<W&&j<H?map[j*W+i]:0}
 function coords(q,c,r){return [q[0]+c*q[2]+r*q[4],q[1]+r*q[3]+c*q[5]]}
 function decimalContrast(q){let best=0;for(const r of [-1.5,-1.25,-1,-.75]){const v=[0,1,2,3].map(c=>{let s=0;for(const off of [-.1,0,.1])s=Math.max(s,site(...coords(q,c+off,r),D));return s;});best=Math.max(best,Math.min(v[1],v[2])-.65*Math.max(v[0],v[3]));}return best;}
 function assess(q,full=false){const [a,b,dx,dy,sx,sy]=q;if(dx<3||dy<3||Math.abs(sx)>.18*dy||Math.abs(sy)>.20*dx)return null;const P=Array.from({length:40},(_,i)=>coords(q,i%4,Math.floor(i/4)));if(P.some(([a,b])=>a<x+1||a>=x+W-1||b<y+1||b>=y+H-1))return null;
 const v=P.map(([a,b])=>site(a,b)),rows=Array.from({length:10},(_,r)=>mean(v.slice(r*4,r*4+4))),cols=Array.from({length:4},(_,c)=>mean(v.filter((_,i)=>i%4===c)));const dec=decimalContrast(q),score=.60*mean(v)+.12*Math.min(...rows.slice(1))+.08*Math.min(...cols)+.20*dec;return full?{score,P,v,rows,cols,dec}:score;}
 const step=Math.max(1,Math.round(p/8)),pitchStep=Math.max(.5,p/20),seeds=[];
 function add(q){const score=assess(q);if(score===null)return;seeds.push({q,score});seeds.sort((a,b)=>b.score-a.score);if(seeds.length>35)seeds.pop()}
 // The prior is only a search seed, not authority; global search is still performed.
 if(prior&&Array.isArray(prior.normalized)&&prior.normalized.length===6&&prior.normalized.every(Number.isFinite)){const n=prior.normalized;add([x+n[0]*W,y+n[1]*H,n[2]*W,n[3]*H,n[4]*W,n[5]*H]);}
 for(let dx=W*.17;dx<=W*.30;dx+=pitchStep)for(let dy=H*.055;dy<=H*.105;dy+=pitchStep){if(dx<3||dy<3)continue;for(let a=x+W*.04;a<=x+W*.33&&a+3*dx<x+W-1;a+=step)for(let b=y+H*.025;b<=y+H*.49&&b+9*dy<y+H-1;b+=step)add([a,b,dx,dy,0,0]);}
 if(!seeds.length)return {status:'unresolved',reason:'no-feasible-lattice'};
 // Coordinate search with affine skew, then separate competing geometric modes.
 const refined=seeds.map(({q,score})=>{q=[...q];for(const k of [1,.5,.25])for(let pass=0;pass<5;pass++){let changed=false;for(let d=0;d<6;d++)for(const sign of [-1,1]){const t=[...q];t[d]+=sign*k*(d<2?step:pitchStep);const s=assess(t);if(s!==null&&s>score+1e-7){q=t;score=s;changed=true}}if(!changed)break;}return {q,score}}).sort((a,b)=>b.score-a.score);
 const best=refined[0],a=assess(best.q,true),[ox,oy,dx,dy,sx,sy]=best.q,minimum=.065;
 const strong=a.v.filter(v=>v>=minimum).length, minRow=Math.min(...a.rows.slice(1)),minCol=Math.min(...a.cols);
 const other=refined.find(t=>mean(a.P.map(([a,b],i)=>Math.hypot(a-coords(t.q,i%4,Math.floor(i/4))[0],b-coords(t.q,i%4,Math.floor(i/4))[1])))>.32*Math.min(dx,dy));
 if(a.score<.12||strong<30||minRow<.065||minCol<.085||a.dec<.06)return {status:'unresolved',reason:'weak-lattice-or-decimal-pair',score:a.score,strong,minRow,minCol,decimalContrast:a.dec};
 const tail=[0,1,2,3].map(c=>{const [X,Y]=coords(best.q,c,10);return X>=x+2&&X<x+W-2&&Y>=y+2&&Y<y+H-2?site(X,Y):0});
 if(tail.every(v=>v>.14)&&mean(tail)>.65*mean(a.v.slice(4)))return {status:'unresolved',reason:'extra-digit-row',score:a.score};
 if(other&&other.score>best.score*.94)return {status:'unresolved',reason:'competing-lattices',score:a.score,alternative:other.score};
 const rawR=a.P.map(([a,b],i)=>R[Math.round(b-y)*W+Math.round(a-x)]),median=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)];
 const typical=median(rawR.slice(4)),zero=median(rawR.slice(0,4));
 const centers=a.P.map(([a,b],i)=>{let r=i<4?clamp(zero,.20*Math.min(dx,dy),.35*Math.min(dx,dy)):clamp(typical,.28*Math.min(dx,dy),.46*Math.min(dx,dy));let best={x:a,y:b,radius:r,evidence:ring(a,b,r),objective:ring(a,b,r)};const pitch=Math.min(dx,dy);for(let u=-.16;u<=.161;u+=.08)for(let v=-.20;v<=.201;v+=.10)for(const f of (i<4?[.24,.29,.34]:[r/pitch])){const X=a+u*pitch,Y=b+v*pitch,R=f*pitch,score=ring(X,Y,R),objective=score-.20*Math.hypot(u,v);if(objective>best.objective)best={x:X,y:Y,radius:R,evidence:score,objective};}delete best.objective;return {...best,symbol:String(Math.floor(i/4)),column:i%4,observed:false}});
 // Decimal searches use smaller rings and independent local evidence.
 const decimals=[1,2].map(c=>{let best=null;for(let row=-1.55;row<=-.55;row+=.075)for(let off=-.14;off<=.14;off+=.07)for(const f of [.14,.19,.24,.29,.34]){const [a,b]=coords(bestGrid(),c+off,row),r=f*Math.min(dx,dy);if(a-r<x||a+r>=x+W||b-r<y||b+r>=y+H)continue;const s=ring(a,b,r);if(!best||s>best.evidence)best={x:a,y:b,radius:r,symbol:'.',column:c,evidence:s,observed:false,row}}return best&&best.evidence>=.08?best:null;});
 function bestGrid(){return [ox,oy,dx,dy,sx,sy]}
 if(decimals.some(d=>!d)||Math.abs(decimals[0].row-decimals[1].row)>.30)return {status:'unresolved',reason:'decimal-pair-not-corroborated',score:a.score};
 // Separate visual ring estimate from conservative mapping radius.
 const all=[...centers,...decimals];for(const c of all){c.ringRadius=c.radius;const distance=Math.min(...all.filter(d=>d!==c).map(d=>Math.hypot(c.x-d.x,c.y-d.y)));c.radius=Math.min(c.radius,.46*distance,c.x-x,x+W-c.x,c.y-y,y+H-c.y);if(!Number.isFinite(c.radius)||c.radius<1)return {status:'unresolved',reason:'unsafe-bubble-spacing'};}
 const normalized=[(ox-x)/W,(oy-y)/H,dx/W,dy/H,sx/W,sy/H];
 return {status:'review-only',automaticAcceptance:false,centers,decimals,score:a.score,strong,minRow,minCol,decimalContrast:a.dec,normalized,affine:best.q,alternative:other?.score??null};
}

// Preserve the previously qualified fit. Invoke the expanded search only when the
// baseline has no supported solution. Taps are a prior, never a forced mapping.
export function recoverLattice(im,w,h,b,options={}){
 const baseline=recoverBaselineLattice(im,w,h,b,options);
 if(baseline.status==='review-only')return baseline;
 return recoverExtendedLattice(im,w,h,b,options);
}
