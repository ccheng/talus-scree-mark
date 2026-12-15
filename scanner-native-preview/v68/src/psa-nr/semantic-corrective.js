// CR1-R6–R8: corrective blank-template evidence. Never authorizes grading.
import {structuralProposal} from './structural-recovery.js';
import {normalizeGlyph} from './semantic-lattice.js';
const median=a=>{const z=[...a].sort((a,b)=>a-b);return z.length?(z[(z.length-1)>>1]+z[z.length>>1])/2:NaN};
const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const pitch=g=>Math.min(...g.pitch);
const valid=g=>Array.isArray(g)&&g.length>=9&&g.slice(0,9).every(Number.isFinite)&&Number.isInteger(g[4])&&g[4]>=0&&g[4]<=9;
const support=(g,r)=>g[4]===r&&g[6]>.025&&g[5]<2.2;
const alt=(g,r)=>g[7]===r&&g[8]>0&&g[6]<.40&&g[5]<2.2;
// Each physical glyph is assigned to its nearest site only, including mismatches.
// Do not discard the raw alternative classifications before auditing the mapping.
export function auditSites(grid,glyphs){
 if(grid?.status!=='provisional'||grid.centers?.length!==40||!Number.isFinite(pitch(grid)))return {status:'unresolved',sites:[]};
 const p=pitch(grid),groups=Array.from({length:40},()=>[]);
 for(const g of glyphs.filter(valid)){
  let j=-1,d=p*.34;for(let i=0;i<40;i++){const q=dist(g,grid.centers[i]);if(q<d){j=i;d=q}}
  if(j>=0)groups[j].push({g,d});
 }
 const sites=groups.map((a,i)=>{
  const expected=Math.floor(i/4);
  // Only demote an outline-sized component if a separately verified ring
  // and stable interior crop establish that this component includes the rim.
  const ring=a.filter(({g})=>g[9]==='ring-interior');
  const contaminated=({g})=>g[9]!=='ring-interior'&&ring.some(({g:q})=>dist(q,g)<.12*p&&g[2]>=1.65*q[10]&&g[3]>=1.65*q[11]&&g[2]<=2.45*q[10]&&g[3]<=2.45*q[11]);
  const active=a.filter(q=>!contaminated(q));
  const conflicts=active.filter(({g})=>g[4]!==expected&&g[5]<2.2&&((g[6]>=.09&&g[7]===g[4]&&g[8]>0)||g[6]>=.40));
  const matches=active.filter(({g})=>support(g,expected)||alt(g,expected)).sort((a,b)=>a.d-b.d);
  const state=conflicts.length?'contradictory':matches.length?(matches[0].g[4]===expected?'supported':'alternative-supported'):a.length?'uncertain':'missing';
  return {index:i,row:expected,column:i%4,expected,center:grid.centers[i],state,
   observations:a.map(({g,d})=>({x:g[0],y:g[1],hog:g[4],distance:g[5],hogMargin:g[6],cnn:g[7],cnnMargin:g[8],residual:d,source:g[9]??'component',ringContamination:contaminated({g})})),
   witness:matches.length&&state!=='contradictory'?matches[0].g.slice(0,2):null};
 });
 return {status:sites.some(s=>s.state==='contradictory')?'contradictory':'review',sites,uncertain:sites.filter(s=>s.state==='uncertain').map(s=>s.index),contradictions:sites.filter(s=>s.state==='contradictory').map(s=>s.index)};
}
// Independent row/column group validation, not point-wise training residual alone.
function solve(A,b){const n=b.length,m=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<n;i++){let k=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[i],m[k]]=[m[k],m[i]];if(Math.abs(m[i][i])<1e-9)return null;const d=m[i][i];for(let j=i;j<=n;j++)m[i][j]/=d;for(let k=0;k<n;k++)if(k!==i){const d=m[k][i];for(let j=i;j<=n;j++)m[k][j]-=d*m[i][j]}}return m.map(r=>r[n])}
const basis=(i,kind)=>{const x=(i%4-1.5)/1.5,y=(Math.floor(i/4)-4.5)/4.5;return kind==='quadratic'?[1,x,y,x*x,x*y,y*y,x*y*y]:[1,x,y]};
function fit(sites,kind){const n=kind==='quadratic'?7:3,A=Array.from({length:n},()=>Array(n).fill(0)),bx=Array(n).fill(0),by=Array(n).fill(0);for(const s of sites){const v=basis(s.index,kind);for(let j=0;j<n;j++){bx[j]+=v[j]*s.witness[0];by[j]+=v[j]*s.witness[1];for(let k=0;k<n;k++)A[j][k]+=v[j]*v[k]}}const x=solve(A,bx),y=solve(A,by);return x&&y?{x,y}:null}
function predict(m,i,kind){const v=basis(i,kind);return [v.reduce((s,x,j)=>s+x*m.x[j],0),v.reduce((s,x,j)=>s+x*m.y[j],0)]}
export function auditGeometry(grid,audit){
 const p=pitch(grid),sites=audit.sites.filter(s=>s.witness);
 if(sites.length<24||new Set(sites.map(s=>s.row)).size<8||new Set(sites.map(s=>s.column)).size!==4)return {status:'insufficient-witnesses'};
 const errors=sites.map(s=>dist(s.center,s.witness)/p),max=Math.max(...errors);
 function cv(kind){
  const held=[];for(const axis of ['row','column'])for(let v=0;v<(axis==='row'?10:4);v++){
   const train=sites.filter(s=>s[axis]!==v),test=sites.filter(s=>s[axis]===v);if(!test.length)continue;
   const m=fit(train,kind);if(!m)return null;
   held.push(...test.map(s=>dist(predict(m,s.index,kind),s.witness)/p));
  }
  const m=fit(sites,kind);if(!m||!held.length)return null;
  return {rms:Math.sqrt(held.reduce((s,x)=>s+x*x,0)/held.length),max:Math.max(...held),centers:Array.from({length:40},(_,i)=>predict(m,i,kind))};
 }
 const affine=cv('affine'),quadratic=cv('quadratic');
 const affineOK=!!affine&&max<=.10&&affine.max<=.14;
 const full=sites.length>=32&&Array.from({length:10},(_,r)=>sites.filter(s=>s.row===r).length>=2).every(Boolean)&&Array.from({length:4},(_,c)=>sites.filter(s=>s.column===c).length>=7).every(Boolean);
 const nonAffine=!!(full&&quadratic&&affine&&quadratic.max<=.10&&quadratic.rms<affine.rms*.60&&quadratic.centers.every((q,i)=>dist(q,grid.centers[i])<=.33*p));
 // Non-affine candidates cannot be mapped with the current affine header/decimal code.
 return {status:affineOK?'affine-supported':nonAffine?'nonlinear-review':'geometry-review',maxResidual:max,affine,quadratic:nonAffine?quadratic:null};
}
// Ring-guided crop: independent elliptical outlines constrain the interior glyph.
// Ring evidence is not a digit identity. Require substantial angular contrast.
function pixel(im,w,h,x,y){x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<w&&y<h?im[y*w+x]:NaN}
function ringEvidence(im,w,h,e){const [x,y,rx,ry]=e,values=[];for(let i=0;i<32;i++){const a=i*Math.PI/16,u=Math.cos(a)*rx,v=Math.sin(a)*ry;const rim=Math.min(...[.85,.95,1,1.07].map(t=>pixel(im,w,h,x+t*u,y+t*v))),out=pixel(im,w,h,x+1.27*u,y+1.27*v);if(Number.isFinite(rim)&&Number.isFinite(out))values.push(out-rim)}
 return values.length===32?values.filter(x=>x>30).length/32:0}
export function extractInterior(im,w,h,e,classify){
 const [x,y,rx,ry]=e;if(![x,y,rx,ry].every(Number.isFinite)||Math.min(rx,ry)<4||Math.max(rx,ry)>40||x-rx<0||y-ry<0||x+rx>=w||y+ry>=h)return null;
 const a=Math.ceil(rx),b=Math.ceil(ry),samples=[];for(let j=-b;j<=b;j++)for(let i=-a;i<=a;i++)if((i/rx)**2+(j/ry)**2<=.78**2)samples.push([i,j,pixel(im,w,h,x+i,y+j)]);
 const vals=samples.map(s=>s[2]).sort((a,b)=>a-b),bg=vals[Math.floor(vals.length*.85)],lo=vals[Math.floor(vals.length*.08)],contrast=bg-lo;
 if(contrast<24)return null;
 const observations=[];
 for(const ratio of [.33,.53]){
  const dark=samples.filter(s=>s[2]<bg-ratio*contrast);if(dark.length<4||dark.length>samples.length*.68)continue;
  const x0=Math.min(...dark.map(s=>s[0])),x1=Math.max(...dark.map(s=>s[0])),y0=Math.min(...dark.map(s=>s[1])),y1=Math.max(...dark.map(s=>s[1])),ww=x1-x0+1,hh=y1-y0+1;
  if(hh<4||ww/hh<.15||ww/hh>1.15)continue;
  // If ink touches the circular mask in many directions, it may be clipped ring ink.
  if(dark.filter(([i,j])=>(i/rx)**2+(j/ry)**2>.73**2).length/dark.length>.16)continue;
  const m=new Uint8Array(ww*hh);for(const [i,j] of dark)m[(j-y0)*ww+i-x0]=1;
  const c=classify(m,ww,hh,ww/hh);
  observations.push({c,ww,hh,descriptor:Array.from(normalizeGlyph(m,ww,hh,ww/hh,24))});
 }
 if(observations.length!==2||observations[0].c.digit!==observations[1].c.digit)return null;
 const {c,ww,hh,descriptor}=observations.sort((a,b)=>a.c.distance-b.c.distance)[0];
 if(c.distance>=2.2||c.margin<=.025)return null;
 return {glyph:[x,y,ww,hh,c.digit,c.distance,c.margin,c.cnn,c.cnnMargin],variants:observations.map(o=>o.c),descriptor,source:'ring-interior'};
}
export function ringGlyphs(im,w,h,classify,ellipseCandidates){
 const rings=ellipseCandidates(im,w,h,true),out=[];
 for(const e of rings){
  const [x,y,rx,ry]=e;
  if(Math.min(rx,ry)<h*.018||Math.max(rx,ry)>h*.065||Math.min(rx,ry)/Math.max(rx,ry)<.7||ringEvidence(im,w,h,e)<.72)continue;
  const v=extractInterior(im,w,h,e,classify);if(v)out.push([...v.glyph,'ring-interior',rx,ry]);
 }
 return out;
}
// Inspect full raster around proposed sites separately. Never erase a contradiction;
// a conflicting independent crop is carried to the teacher, not normalized.
export function evaluateProposal(grid,glyphs){
 if(grid.status!=='provisional')return {status:'unresolved',reason:grid.reason};
 const semantic=auditSites(grid,glyphs),geometry=auditGeometry(grid,semantic);
 return {status:semantic.status==='contradictory'?'blocked-symbols':geometry.status==='affine-supported'?'provisional-review':'blocked-geometry',grid,semantic,geometry,automaticAcceptance:false};
}
export function discoverCorrective(im,w,h,classify,{locateDigits,reconstructWithConsensus,ellipseCandidates,corroborate,corroborateStructure,anchors,peers=[]}){
 const direct=locateDigits(im,w,h,classify),first=reconstructWithConsensus(direct,w,h);
 let a=evaluateProposal(first,direct),ring=[];
 // Ring path complements, never overrules incompatible/competing or contradictory evidence.
 if((first.status==='provisional'&&(a.status==='blocked-symbols'||a.semantic?.uncertain?.length||direct.some(g=>g[2]/g[3]>.85&&g[3]>Math.min(...first.pitch)*.58)))||['insufficient-consistent-sequences','insufficient-glyphs','insufficient-classified-glyphs','no-semantic-pitch'].includes(first.reason)){
  try{ring=ringGlyphs(im,w,h,classify,ellipseCandidates)}catch{}
 }
 if(first.status==='provisional'&&ring.length){a=evaluateProposal(first,[...direct,...ring]);}
 if(first.status!=='provisional'&&ring.length>=24){
  const second=reconstructWithConsensus(ring.map(g=>g.slice(0,9)),w,h);
  if(second.status==='provisional')a=evaluateProposal(second,[...direct,...ring]);
 }
 if(a.status==='provisional-review'){
   const peerEvidence=peerGlyphEvidence(im,w,h,a.grid,a.semantic,classify,peers);
   a={...a,semantic:collectiveDigitReview(a.semantic,peerEvidence)};
 }
 if(a.status==='provisional-review'&&a.semantic.uncertain.length){a={...a,status:'blocked-uncertain'};}
 if(a.status==='provisional-review'){
  const structure=corroborateStructure(im,w,h,corroborate(im,w,h,a.grid));
  a={...a,structure,numberSuggestion:suggestHeaderNumber(structure,direct)};
 }
 // Structure-first fallback is review-only. Existing hard semantic results remain untouched.
 const incomplete=a.status==='provisional-review'&&(!a.structure||a.structure.centers?.length!==40||a.structure.decimals?.length!==2);
 if(a.status!=='provisional-review'||incomplete)a=structuralProposal(im,w,h,a,direct,ring,{auditSites,extractInterior,classify,anchors,allowIncomplete:incomplete,resolveCollective:(grid,audit)=>collectiveDigitReview(audit,peerGlyphEvidence(im,w,h,grid,audit,classify,peers))});
 return {...a,directCount:direct.length,ringCount:ring.length};
}
// R4: explicitly bounded candidate question-number strip; no sequential assumption.
// This is token suggestion, not recognition of NR prefix or authoritative numbering.
export function suggestNumber(tokens,{maxDigits=3}={}){
 if(!Array.isArray(tokens)||tokens.length>24)return {status:'unresolved',reason:'invalid-tokens'};
 const eligible=tokens.filter(g=>valid(g)&&g[5]<1.7&&g[6]>=.08);
 if(!eligible.length)return {status:'unresolved',reason:'missing-number'};
 const sorted=[...eligible].sort((a,b)=>a[0]-b[0]),runs=[];
 for(const g of sorted){const prev=runs.at(-1)?.at(-1);if(prev&&Math.abs(g[1]-prev[1])<=.30*Math.max(g[3],prev[3])&&g[0]-prev[0]-(g[2]+prev[2])/2>=-.15*g[3]&&g[0]-prev[0]-(g[2]+prev[2])/2<=.55*g[3])runs.at(-1).push(g);else runs.push([g]);}
 if(runs.length!==1||runs[0].length>maxDigits)return {status:'unresolved',reason:'competing-tokens'};
 const run=runs[0],s=run.map(g=>g[4]).join(''),number=Number(s);
 if(s[0]==='0'||number<1||number>999||run.some(g=>g[7]!==g[4]&&g[6]<.40))return {status:'unresolved',reason:'uncertain-number'};
 return {status:'suggested',number,requiresConfirmation:true,source:'bounded-printed-number-strip',observations:run.map(g=>({x:g[0],y:g[1],digit:g[4],hogMargin:g[6],cnn:g[7]}))};
}

// Explicit admission boundary. Preserve blocked geometry in an unresolved draft.
export function guardedMapping(result,region,mapSemanticGrid){
 if(result?.status!=='provisional-review'||result.automaticAcceptance!==false||result.semantic?.status!=='review'||result.semantic.sites?.length!==40||result.semantic.contradictions?.length!==0||result.semantic.uncertain?.length!==0||result.geometry?.status!=='affine-supported'||!result.structure)return null;
 if(result.structure.centers?.length!==40||result.semantic.sites.some((s,i)=>s.index!==i||s.row!==Math.floor(i/4)||s.column!==i%4||s.expected!==Math.floor(i/4)||!['supported','alternative-supported','missing'].includes(s.state)||!Array.isArray(s.center)||!Array.isArray(result.structure.centers[i])||dist(s.center,result.structure.centers[i])>1e-8))return null;
 return mapSemanticGrid(result.structure,region);
}

// Number-only strip to the right of a corroborated four-box header. A suggestion
// never proves the NR prefix or question identity, and always requires confirmation.
export function suggestHeaderNumber(grid,glyphs){
 if(!grid?.headerVerified||!grid.header||!Array.isArray(grid.affine))return null;
 const [o,u,v]=grid.affine,det=u[0]*v[1]-u[1]*v[0];if(!Number.isFinite(det)||Math.abs(det)<1e-6)return null;
 const tokens=glyphs.filter(g=>{const x=g[0]-o[0],y=g[1]-o[1],c=(x*v[1]-y*v[0])/det,r=(u[0]*y-u[1]*x)/det;return c>=1.55&&c<=3.4&&r>=grid.header.top-1.45&&r<=grid.header.top-.18;});
 const s=suggestNumber(tokens);return s.status==='suggested'?s:null;
}

export function collectiveDigitReview(audit,peerEvidence={}){
 if(audit?.sites?.length!==40||audit.contradictions?.length||audit.status!=='review')return audit;
 const supported=s=>['supported','alternative-supported'].includes(s.state);
 const rows=Array.from({length:10},(_,r)=>audit.sites.filter(s=>s.row===r&&supported(s)).length);
 const columns=Array.from({length:4},(_,c)=>audit.sites.filter(s=>s.column===c&&supported(s)).length);
 if(rows.some(n=>n<2)||columns.some(n=>n<6))return audit;
 const sites=audit.sites.map(s=>{
  if(s.state!=='uncertain')return s;
  const column=audit.sites.filter(t=>t.column===s.column&&t!==s&&supported(t));
  const unique=new Set(column.map(t=>t.expected)).size===9&&column.every(t=>t.expected!==s.expected);
  const peer=peerEvidence[s.index];
  const reason=rows[s.row]===3?'row-consensus':unique&&rows[s.row]>=2?'column-completion':peer?.matched&&rows[s.row]>=2&&column.length>=7?'cross-grid-glyph':null;
  return reason?{...s,state:'missing',collectiveEvidence:reason, ...(peer?.matched?{peerEvidence:peer}:{}),identityInferred:true}:s;
 });
 return {...audit,sites,uncertain:sites.filter(s=>s.state==='uncertain').map(s=>s.index),collective:{rows,columns}};
}

// Same-sheet font corroboration: reference labels are admitted only from
// independent double-model interior observations, not the saved slot labels.
export function peerGlyphEvidence(im,w,h,grid,audit,classify,peers){
 if(!peers?.length||!audit?.uncertain?.length||audit.contradictions?.length||!grid?.pitch)return {};
 const bank=Array.from({length:10},()=>[]);
 for(const peer of peers.slice(0,2)){
  if(!Number.isInteger(peer.width)||!Number.isInteger(peer.height)||peer.width*peer.height>700000||peer.cells?.length!==40||peer.pixels?.length!==peer.width*peer.height)continue;
  const observed=[];
  for(const c of peer.cells){
   const g=extractInterior(peer.pixels,peer.width,peer.height,[c.x,c.y,c.radius,c.radius],classify);
   if(g&&g.variants.every(v=>v.digit===c.digit&&v.cnn===c.digit&&v.margin>=.09&&v.cnnMargin>0))observed.push({digit:c.digit,descriptor:g.descriptor});
  }
  if(observed.length<28||new Set(observed.map(g=>g.digit)).size!==10)continue;
  for(const g of observed)bank[g.digit].push(g.descriptor);
 }
 if(bank.some(a=>a.length<2))return {};
 const result={};
 const distance=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0)/a.length);
 for(const index of audit.uncertain){
  const s=audit.sites[index],r=Math.min(...grid.pitch)*.32;
  const g=extractInterior(im,w,h,[...s.center,r,r],classify);
  if(!g)continue;
  const scores=bank.map(a=>a.map(b=>distance(g.descriptor,b)).sort((x,y)=>x-y).slice(0,2).reduce((x,y)=>x+y,0)/2);
  const expected=scores[s.expected],rival=Math.min(...scores.filter((_,i)=>i!==s.expected));
  if(expected<=.19&&rival-expected>=.065)result[index]={matched:true,expectedDistance:expected,rivalDistance:rival,referenceCount:bank[s.expected].length};
 }
 return result;
}
