// R8h: measured contextual evidence, never labels borrowed from an assigned mapping.
const median=a=>{const b=[...a].sort((x,y)=>x-y);return (b[Math.floor((b.length-1)/2)]+b[Math.floor(b.length/2)])/2;};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const letters='ABCDE';
const reliable=g=>typeof g[4]==='string'&&g[5]<1.7&&g[6]>.05;
const strong=g=>reliable(g)&&g[6]>.12;
const ordered=a=>[...a].sort((p,q)=>p[0]-q[0]);
const rowY=a=>median(a.map(q=>q[1]));
const pitch=a=>median(a.slice(1).map((q,i)=>q[0]-a[i][0]));
function interior(a,obs){
 const hits=[],conflicts=[];
 for(const [i,p] of a.entries()){
  const near=obs.filter(g=>dist(g,p)<=Math.max(1.7,.70*p[2])&&reliable(g));
  hits.push(near.some(g=>g[4]===letters[i]));
  for(const g of near)if((/^[A-E]$/.test(g[4])&&g[4]!==letters[i])||strong(g)&&/^[0-9]$/.test(g[4]))conflicts.push({column:i,label:g[4]});
 }
 return {hits,conflicts};
}
function extraOption(a,obs){
 const d=pitch(a),last=a.at(-1);
 return a.length===4&&obs.some(g=>reliable(g)&&g[4]==='E'&&dist(g,[last[0]+d,last[1]])<=Math.min(4,.2*d));
}
export function directContradiction(a,obs){return interior(ordered(a),obs).conflicts.length>0||extraOption(ordered(a),obs);}
function numbers(a,obs){
 const x=a[0][0],y=rowY(a),d=pitch(a);
 // Strictly left of the first ring; do not use inferred item IDs or count.
 const glyphs=obs.filter(g=>reliable(g)&&/^[0-9]$/.test(g[4])&&x-g[0]>=Math.max(5,a[0][2]+2)&&x-g[0]<=Math.min(45,2.5*d)&&Math.abs(g[1]-y)<=3.8);
 // Deduplicate repeat observations from page and local crops; conflicting labels at same site abstain.
 const clusters=[];
 for(const g of [...glyphs].sort((a,b)=>a[0]-b[0])){
  const prev=clusters.find(q=>dist(q[0],g)<=1.6);
  if(prev)prev.push(g);else clusters.push([g]);
 }
 if(clusters.some(q=>new Set(q.map(g=>g[4])).size!==1))return null;
 const v=clusters.map(q=>q.sort((a,b)=>b[6]-a[6])[0]);
 if(!v.length||v.length>3)return null;
 for(let i=1;i<v.length;i++){
  const a=v[i-1],b=v[i],h=Math.max(a[3],b[3]),gap=b[0]-a[0]-(a[2]+b[2])/2;
  if(Math.abs(a[1]-b[1])>.35*h||gap<-.15*h||gap>.55*h||b[3]/a[3]<.55||b[3]/a[3]>1.8)return null;
 }
 const n=Number(v.map(g=>g[4]).join(''));
 return Number.isInteger(n)&&n>=1&&n<=300?n:null;
}
function headerEvidence(a,obs,top){
 const d=pitch(a),tol=Math.min(4,.2*d),y=rowY(a);
 const candidates=obs.filter(g=>reliable(g)&&/^[A-E]$/.test(g[4])&&y-g[1]>=7&&y-g[1]<=180&&g[1]<top-5&&a.some(p=>Math.abs(p[0]-g[0])<=tol));
 const rows=[];
 for(const g of candidates){const r=rows.find(q=>Math.abs(q[0][1]-g[1])<=2.5);if(r)r.push(g);else rows.push([g]);}
 const out=[];
 for(const r of rows){
  const hits=a.map((p,i)=>r.some(g=>Math.abs(p[0]-g[0])<=tol&&g[4]===letters[i]));
  const contradiction=a.some((p,i)=>r.some(g=>Math.abs(p[0]-g[0])<=tol&&g[4]!==letters[i]));
  const extra=a.length===4&&obs.some(g=>reliable(g)&&g[4]==='E'&&Math.abs(g[0]-a.at(-1)[0]-d)<=tol&&Math.abs(g[1]-r[0][1])<=2.5);
  if(hits.filter(Boolean).length>=3)out.push({hits,contradiction:contradiction||extra,y:r[0][1]});
 }
 if(out.some(r=>r.contradiction))return {blocked:true,hits:a.map(()=>false)};
 const q=out.sort((a,b)=>b.y-a.y)[0];return {blocked:false,hits:q?.hits??a.map(()=>false)};
}
export function contextualMC(raw,peers,obs){
 const a=ordered(raw),y=rowY(a),d=pitch(a);
 if(![4,5].includes(a.length)||d<=0||a.some(p=>Math.abs(p[1]-y)>2.5))return {reason:'context-invalid-row'};
 const target=interior(a,obs);
 if(target.conflicts.length||extraOption(a,obs))return {reason:'context-printed-contradiction'};
 const number=numbers(a,obs);
 if(number===null)return {reason:'context-target-number-unresolved'};
 const aligned=[];
 for(const p of peers){
  if(p.kind!==1||p.points.length!==a.length||p.symbols?.join('')!==letters.slice(0,a.length))continue;
  const b=ordered(p.points),dy=rowY(b)-y;
  if(Math.abs(dy)<8||Math.abs(dy)>90||b.some((p,i)=>Math.abs(p[0]-a[i][0])>Math.min(2.5,.17*d)))continue;
  const n=numbers(b,obs);const ev=interior(b,obs);
  if(ev.conflicts.length||extraOption(b,obs))return {reason:'context-peer-contradiction'};
  if(n===null)continue;
  const dn=n-number;
  if(!dn||Math.sign(dn)!==Math.sign(dy)||Math.abs(dn)>5||Math.abs(dy/dn)<8||Math.abs(dy/dn)>60)return {reason:'context-number-contradiction'};
  aligned.push({b,dy,n,ev,step:dy/dn});
 }
 if(aligned.length<2)return {reason:'context-insufficient-numbered-peers'};
 aligned.sort((a,b)=>Math.abs(a.dy)-Math.abs(b.dy));
 const near=aligned.slice(0,2);
 if(near[0].n===near[1].n||Math.abs(near[0].step-near[1].step)>Math.max(3,.25*median(near.map(z=>z.step))))return {reason:'context-inconsistent-row-spacing'};
 const top=Math.min(y,...near.map(z=>rowY(z.b))),h=headerEvidence(a,obs,top);
 if(h.blocked)return {reason:'context-header-contradiction'};
 const nTarget=target.hits.filter(Boolean).length;
 if(nTarget<2&&!(nTarget>=1&&h.hits.filter(Boolean).length>=3))return {reason:'context-target-letter-support'};
 const union=a.map((p,i)=>target.hits[i]||h.hits[i]||near.some(z=>z.ev.hits[i]));
 if(!union.every(Boolean))return {reason:'context-incomplete-column-evidence'};
 return {evidence:{type:'numbered-peer-context',number,peers:near.map(z=>z.n),targetLetters:target.hits,peerLetters:near.map(z=>z.ev.hits),headerLetters:h.hits}};
}
