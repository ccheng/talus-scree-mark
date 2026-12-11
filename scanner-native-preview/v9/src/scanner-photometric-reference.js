import {toGrayImage,grayAt} from './omr-image.js';
import {pageTransform} from './markerless-registration.js';
import {project,invertProjective} from './projective.js';
import {applyAffine} from './scanner-grid-fit.js';
import {observeBubble,thresholds} from './marks.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const modes=['brightest','second-brightest','p85','whole-witness'];
const valid=q=>q?.quality?.usable&&Number.isFinite(q.score)&&q.score>=0;
const safe=q=>valid(q)&&q.score<=.55;
const usable=q=>valid(q);
const summary=(q,kind)=>({usable:Number(usable(q)),keySafe:Number(safe(q)),plainBlank:Number(kind==='mc'&&valid(q)&&q.score<=thresholds.maximumBlankFill)});
export function percentile85(values){
 const a=[...values].sort((x,y)=>x-y),k=.85*(a.length-1),i=Math.floor(k);return a.length?Math.round(a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(k-i)):null;
}
export function rankPatches(samples){
 if(samples.length<3||samples.some(s=>s.length!==samples[0].length))return null;
 const n=samples[0].length,high=new Uint8Array(n),second=new Uint8Array(n),p85=new Uint8Array(n);
 for(let k=0;k<n;k++){const v=samples.map(s=>s[k]).sort((a,b)=>a-b);high[k]=v.at(-1);second[k]=v.at(-2);p85[k]=percentile85(v);}
 return {'brightest':high,'second-brightest':second,p85};
}
// Actual blank witnesses are selected from the same physical site on
// different independently aligned pages. Do not whiten an NR digit just
// because it is dark. Require agreement in the low-ink image cohort.
export function chooseBlankWitness(candidates,kind,core){
 const a=candidates.filter(c=>valid(c.quality)).sort((x,y)=>x.quality.score-y.quality.score);
 if(a.length<3)return null;
 for(let i=0;i<Math.min(2,a.length-1);i++){
  const x=a[i],score=x.quality.score;
  if(kind==='mc'&&score>.17||kind==='nr'&&score>.72)continue;
  const matches=a.filter((y,j)=>j!==i&&Math.abs(y.quality.score-score)<=.075&&core.reduce((s,k)=>s+Math.abs(x.pixels[k]-y.pixels[k]),0)/Math.max(1,core.length)<=24);
  if(matches.length)return {pixels:x.pixels,quality:x.quality,witnesses:matches.length+1};
 }
 return null;
}
export function selectReferencePatch(kind,before,candidates,witness){
 if(!witness)return null;
 const w=witness.quality;
 const preserves=q=>valid(q)&&(!valid(before)||q.quality.outlineSupport>=before.quality.outlineSupport-.125&&q.quality.contrast>=Math.max(28,.65*before.quality.contrast));
 if(kind==='nr'){
  // Preserve complete measured printed glyph, not pixelwise maxima.
  const v=candidates['whole-witness'];
  if(!v||!preserves(v.quality))return null;
  return !valid(before)||Math.abs(before.score-v.quality.score)>.045?'whole-witness':null;
 }
 const ranked=modes.map(mode=>({mode,...candidates[mode]})).filter(c=>preserves(c.quality)&&c.quality.score>=w.score-.045&&c.quality.score<=w.score+.045).sort((a,b)=>a.quality.score-b.quality.score);
 if(!ranked.length)return null;
 return !valid(before)||ranked[0].quality.score<before.score-.015?ranked[0].mode:null;
}
function pixelsForSite(site,matrix,inverse,base,all){
 const p=site.choice,r=1.24*p.radius;
 const corners=[[-1,-1],[-1,1],[1,-1],[1,1]].map(([x,y])=>project(matrix,p.x+x*r,p.y+y*r));
 if(corners.some(q=>!q))return null;
 const x=Math.max(0,Math.floor(Math.min(...corners.map(q=>q.x)))),X=Math.min(base.width-1,Math.ceil(Math.max(...corners.map(q=>q.x))));
 const y=Math.max(0,Math.floor(Math.min(...corners.map(q=>q.y)))),Y=Math.min(base.height-1,Math.ceil(Math.max(...corners.map(q=>q.y))));
 const offsets=[],points=[],core=[];
 for(let j=y;j<=Y;j++)for(let i=x;i<=X;i++){
  const q=project(inverse,i,j);
  if(!q||dist(p,q)>r||all.some(s=>s!==site&&dist(s.choice,q)<=dist(p,q)))continue;
  if(dist(p,q)<=.7*p.radius)core.push(offsets.length);
  offsets.push(j*base.width+i);points.push(q);
 }
 return core.length>=9&&offsets.length<=2000?{offsets,points,core,samples:[]}:null;
}
const fresh=()=>({sites:0,usable:0,keySafe:0,plainBlank:0});
function add(s,q,kind){const v=summary(q,kind);s.sites++;for(const k of Object.keys(v))s[k]+=v[k];}
export async function reconstructPhotometricReference(pdf,blank,profile,aligned,signal,progress,diagnostics){
 const base=toGrayImage(blank),matrix=pageTransform(profile.page,blank.pdfCorners),inverse=matrix&&invertProjective(matrix);
 const sites=profile.components.flatMap(b=>b.items.flatMap(i=>(i.kind==='mc'?[i.choices]:i.slots.map(s=>s.choices)).flat().map(c=>{const {blankInk,...choice}=c;return {kind:i.kind,choice};})));
 const stats={samples:0,sites:sites.length,qualified:0,replaced:0,localCenters:0,methods:Object.fromEntries(modes.map(k=>[k,0])),kinds:Object.fromEntries(['mc','nr'].map(k=>[k,Object.fromEntries(['before',...modes,'selected'].map(m=>[m,fresh()]))]))};
 if(!inverse||aligned.length<3||sites.length>700){diagnostics?.photometric(stats);return blank;}
 const patches=sites.map(s=>({...s,patch:pixelsForSite(s,matrix,inverse,base,sites)}));
 stats.status='compared';
 for(const a of aligned){
  signal.throwIfAborted();progress('Reconstructing verified bubble sites: sample '+(stats.samples+1)+' of '+aligned.length+'…');
  const image=await pdf.render(a.index),pose=pageTransform(image.pdfPage,image.pdfCorners);
  if(!pose||Math.abs(image.pdfPage.width-profile.page.width)>.1||Math.abs(image.pdfPage.height-profile.page.height)>.1)continue;
  const gray=toGrayImage(image);stats.samples++;
  for(const s of patches){
   const p=s.patch;if(!p)continue;
   const c=s.choice,near=(a.rings??[]).filter(q=>dist(q,c)<=Math.min(1.15,.38*c.radius)&&Math.abs(q.radius-c.radius)<=.30*c.radius).sort((x,y)=>dist(x,c)-dist(y,c));
   const ring=near.length&&!near.some(q=>dist(q,near[0])>.55)?near[0]:null;
   if(ring)stats.localCenters++;
   const dx=ring?ring.x-c.x:0,dy=ring?ring.y-c.y:0;
   const values=new Uint8Array(p.points.length);let ok=true;
   for(let j=0;j<p.points.length;j++){const q=applyAffine(a.matrix,{x:p.points[j].x+dx,y:p.points[j].y+dy}),v=project(pose,q.x,q.y),g=v?grayAt(gray,v.x,v.y):NaN;if(!Number.isFinite(g)){ok=false;break;}values[j]=Math.round(g);}
   if(ok)p.samples.push(values);
  }
 }
 const trial={...base,values:base.values.slice()},output=base.values.slice();
 for(const s of patches){
  signal.throwIfAborted();
  const p=s.patch,table=stats.kinds[s.kind],before=observeBubble(base,matrix,s.choice);
  add(table.before,before,s.kind);
  if(!p||p.samples.length<3){for(const k of modes)add(table[k],before,s.kind);add(table.selected,before,s.kind);continue;}
  const measure=pixels=>{p.offsets.forEach((v,k)=>{trial.values[v]=pixels[k];});const q=observeBubble(trial,matrix,s.choice);p.offsets.forEach(v=>{trial.values[v]=base.values[v];});return q;};
  const samples=p.samples.map(pixels=>({pixels,quality:measure(pixels)})),witness=chooseBlankWitness(samples,s.kind,p.core),ranks=rankPatches(p.samples);
  if(witness)stats.qualified++;
  const candidates=Object.fromEntries(Object.entries(ranks).map(([k,pixels])=>[k,{pixels,quality:measure(pixels)}]));
  if(witness)candidates['whole-witness']=witness;
  for(const k of modes)add(table[k],candidates[k]?.quality??before,s.kind);
  const mode=selectReferencePatch(s.kind,before,candidates,witness),chosen=mode?candidates[mode]:null;
  add(table.selected,chosen?.quality??before,s.kind);
  if(chosen){stats.replaced++;stats.methods[mode]++;p.offsets.forEach((v,k)=>{output[v]=chosen.pixels[k];});}
 }
 // Re-evaluate the assembled image: neighboring patches can affect background.
 const assembled={...base,values:output};
 for(const kind of ['mc','nr']){
  const table=stats.kinds[kind];table.selected=fresh();
  for(const s of sites.filter(s=>s.kind===kind))add(table.selected,observeBubble(assembled,matrix,s.choice),kind);
 }
 if(['mc','nr'].some(k=>stats.kinds[k].selected.usable<stats.kinds[k].before.usable||stats.kinds[k].selected.keySafe<stats.kinds[k].before.keySafe||stats.kinds[k].selected.plainBlank<stats.kinds[k].before.plainBlank)){
  stats.status='rejected-composite';diagnostics?.photometric(stats);return blank;
 }
 diagnostics?.photometric(stats);
 if(!stats.replaced)return blank;
 const pixels=blank.pixels instanceof Uint8ClampedArray?blank.pixels.slice():new Uint8ClampedArray(blank.pixels.data);
 for(let i=0;i<output.length;i++)if(output[i]!==base.values[i]){pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=output[i];pixels[i*4+3]=255;}
 return {...blank,pixels};
}
