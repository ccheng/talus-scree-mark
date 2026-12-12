// Structural identity first; isolated symbol disagreements are advisory.
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const good=g=>typeof g[4]==='string'&&g[5]<1.7&&g[6]>.05;
const alphabet='ABCDE';
const rawPoint=o=>[o.x,o.y,o.radius];
function labels(q,obs,whole){
 const psa=obs.filter(g=>good(g)&&dist(g,q)<=Math.max(1.7,.7*q[2])).map(g=>g[4]);
 const hits=whole.filter(o=>dist(rawPoint(o),q)<=Math.min(1.25,.4*q[2])&&o.radius/q[2]>=.75&&o.radius/q[2]<=1.3);
 const r=hits.length===1?hits[0].label:null;
 return {psa,r};
}
function rawNear(q,whole,r){return whole.some(o=>dist(rawPoint(o),q)<=Math.max(1.5,.6*r)&&o.radius/r>=.6&&o.radius/r<=1.45);}
function rowShape(a){
 if(![4,5].includes(a.length)||a.some(p=>p.length!==3||!p.every(Number.isFinite)||p[2]<=0))return null;
 const s=[...a].sort((p,q)=>p[0]-q[0]),y=median(s.map(q=>q[1])),r=median(s.map(q=>q[2])),d=s.slice(1).map((q,i)=>q[0]-s[i][0]),pitch=median(d);
 if(pitch<Math.max(8,2.3*r)||pitch>33||d.some(x=>Math.abs(x-pitch)>Math.max(1.2,.14*pitch))||s.some(q=>Math.abs(q[1]-y)>Math.max(1.25,.33*r)||q[2]<.65*r||q[2]>1.45*r))return null;
 return {s,y,r,pitch};
}
function numberEvidence(a,obs){
 const x=a.s[0][0];
 return obs.some(g=>good(g)&&/^[0-9]$/.test(g[4])&&x-g[0]>=Math.max(5,a.r+2)&&x-g[0]<=Math.min(42,2.5*a.pitch)&&Math.abs(g[1]-a.y)<=4);
}
function headerEvidence(a,obs){
 const {s,pitch,y}=a,tol=Math.min(4,.20*pitch);
 const glyph=obs.filter(g=>good(g)&&/^[A-E]$/.test(g[4])&&y-g[1]>=7&&y-g[1]<=180);
 const rows=[];
 for(const g of glyph){const row=rows.find(q=>Math.abs(q[0][1]-g[1])<=2.5);if(row)row.push(g);else rows.push([g]);}
 return rows.some(row=>s.filter((q,i)=>row.some(g=>g[4]===alphabet[i]&&Math.abs(q[0]-g[0])<=tol)).length>=3&&!(s.length===4&&row.some(g=>g[4]==='E'&&Math.abs(g[0]-s.at(-1)[0]-pitch)<=tol)));
}
function witness(a,obs,whole){
 const ev=a.s.map(q=>labels(q,obs,whole));
 const correct=ev.filter((e,i)=>e.r===alphabet[i]||e.psa.includes(alphabet[i])).length;
 // Only calibrated whole-ring categories can establish competing type.
 // Individual glyph mistakes and within-type label disagreements are advisory.
 const digits=ev.filter(e=>e.r&&/^[0-9]$/.test(e.r)).length;
 const letters=ev.filter(e=>e.r&&/^[A-E]$/.test(e.r)).length;
 return {correct,digits,letters};
}
export function mcConvention(choices,obs,whole,peers,arm){
 const a=rowShape(choices);if(!a)return {reason:'MC-irregular-geometry'};
 const {s,y,r,pitch}=a;
 if(rawNear([s[0][0]-pitch,y],whole,r)||rawNear([s.at(-1)[0]+pitch,y],whole,r))return {reason:'MC-ambiguous-cardinality'};
 const aligned=peers.flatMap(p=>{
  if(p.kind!==1||p.symbols?.join('')!==alphabet.slice(0,p.points.length))return [];
  const b=rowShape(p.points);if(!b||Math.abs(b.y-y)<8||Math.abs(b.y-y)>110||Math.abs(b.s[0][0]-s[0][0])>2.5||Math.abs(b.pitch-pitch)>Math.max(1.2,.12*pitch))return [];
  return [b];
 });
 if(aligned.some(b=>b.s.length!==s.length))return {reason:'MC-conflicting-peer-cardinality'};
 const e=witness(a,obs,whole),number=numberEvidence(a,obs),header=headerEvidence(a,obs);
 const peer=aligned.filter(b=>numberEvidence(b,obs)),peerLetter=peer.some(b=>witness(b,obs,whole).correct>=1||headerEvidence(b,obs));
 if(arm==='corroborated'){
  if(e.digits>=2&&e.digits>e.letters)return {reason:'MC-competing-digit-type'};
  if(!(e.correct>=2||header||(number&&peer.length>=1&&(e.correct>=1||peerLetter))))return {reason:'MC-insufficient-identity'};
 }
 return {evidence:{type:'MC-convention',arm,expectedLetters:e.correct,wholeDigits:e.digits,wholeLetters:e.letters,number,header,numberedPeers:peer.length,peerLetter}};
}
export function nrLattice(seed){
 if(![40,42].includes(seed.length)||seed.some(p=>p.length!==3||!p.every(Number.isFinite)||p[2]<=0))return null;
 const a=[...seed].sort((p,q)=>p[0]-q[0]),cols=[];
 // Cluster measured x axes; each column has 10 or 11 sites.
 for(const p of a){const c=cols.find(c=>Math.abs(median(c.map(q=>q[0]))-p[0])<=2.8);if(c)c.push(p);else cols.push([p]);}
 if(cols.length!==4)return null;
 const counts=cols.map(c=>c.length);
 if(!(JSON.stringify(counts)==='[10,10,10,10]'||JSON.stringify(counts)==='[10,11,11,10]'))return null;
 cols.forEach(c=>c.sort((p,q)=>p[1]-q[1]));
 const axes=cols.map(c=>median(c.map(q=>q[0]))),dx=axes.slice(1).map((x,i)=>x-axes[i]),px=median(dx);
 const rows=cols.map(c=>c.slice(-10)),ys=Array.from({length:10},(_,j)=>median(rows.map(c=>c[j][1]))),dy=ys.slice(1).map((y,i)=>y-ys[i]),py=median(dy),r=median(seed.map(q=>q[2]));
 if(px<Math.max(10,2.2*r)||px>32||py<Math.max(8,2.2*r)||py>28||dx.some(x=>Math.abs(x-px)>Math.max(1.5,.13*px))||dy.some(y=>Math.abs(y-py)>Math.max(1.5,.13*py)))return null;
 if(rows.some((c,k)=>c.some((q,j)=>Math.abs(q[0]-axes[k])>Math.max(1.5,.35*r)||Math.abs(q[1]-ys[j])>Math.max(1.5,.35*r))))return null;
 const expected=cols.flatMap((c,k)=>{
  const dec=k===1||k===2;
  return [...(dec?[{point:c.length===11?c[0]:[axes[k],ys[0]-py,r],column:k,symbol:'.'}]:[]),...rows[k].map((point,j)=>({point,column:k,symbol:String(j)}))];
 });
 for(const e of expected.filter(q=>q.symbol==='.'))if(Math.abs(e.point[0]-axes[e.column])>1.5||Math.abs(e.point[1]-(ys[0]-py))>Math.max(1.6,.18*py))return null;
 return {expected,axes,ys,px,py,r};
}
export function nrConvention(measured,obs,whole,arm){
 const l=nrLattice(measured);if(!l||measured.length!==42)return {reason:'NR-invalid-measured-lattice'};
 // Outer columns must not have competing decimal sites.
 if([0,3].some(k=>rawNear([l.axes[k],l.ys[0]-l.py],whole,l.r)))return {reason:'NR-competing-decimal-layout'};
 const digits=new Set(),rows=new Set();let digitSites=0,letterSites=0;
 for(const e of l.expected){
  if(e.symbol==='.')continue;
  const v=labels(e.point,obs,whole);
  // PSA digit evidence alone may be segmentation noise; only count if it
  // agrees with the conventional row OR whole-ring predicts digit category.
  const d=(v.r&&/^[0-9]$/.test(v.r))||v.psa.includes(e.symbol);
  if(d){digits.add(e.column);rows.add(e.symbol);digitSites++;}
  if(v.r&&/^[A-E]$/.test(v.r))letterSites++;
 }
 if(arm==='corroborated'){
  if(letterSites>=3&&letterSites>digitSites)return {reason:'NR-competing-letter-type'};
  if(digitSites<8||digits.size<3||rows.size<4)return {reason:'NR-insufficient-distributed-digit-evidence'};
 }
 return {evidence:{type:'NR-convention',arm,digitSites,digitColumns:digits.size,digitRows:rows.size,letterSites},ordered:l.expected};
}
