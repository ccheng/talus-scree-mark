import {circles,rim,pairLayouts,rowCandidates} from '../v73/src/scanner-collective.js';
import {fitGridAffine,applyAffine} from '../v73/src/scanner-grid-fit.js';
import {startGlyphResearch} from './glyph-runtime.js';

const near=(a,b,k)=>Math.hypot(a.x-b.x,a.y-b.y)<k*b.radius;
const ink=(g,x,y)=>g.values[Math.floor(y)*g.width+Math.floor(x)]<165;

// A letter in a word often has another stroke just beyond its outline.
// Look at the original baseline before removing any pixels for the audit.
export function context(g,p){
 const {x,y,radius:r}=p;
 function side(sign){
  let rows=0;
  for(let j=-Math.floor(.8*r);j<=.8*r;j++){
   for(let i=Math.ceil(1.17*r);i<=1.66*r;i++){
    const u=x+sign*i;
    if(u>=0&&u<g.width&&ink(g,u,y+j)){rows++;break;}
   }
  }
  return rows>=.58*r;
 }
 const sides=Number(side(-1))+Number(side(1));
 let edge=0;
 for(let i=0;i<32;i++){
  const a=Math.PI*i/16;
  if([.82,.92,1].some(k=>ink(g,x+r*k*Math.cos(a),y+r*k*Math.sin(a))))edge++;
 }
 return {sides,edge};
}
function crop(g,p){
 const r=Math.ceil(p.radius*1.12),width=2*r;
 const pixels=Uint8Array.from({length:width*width},(_,i)=>{
  const x=Math.floor(p.x)-r+i%width,y=Math.floor(p.y)-r+Math.floor(i/width);
  return x<0||x>=g.width||y<0||y>=g.height?255:g.values[y*g.width+x];
 });
 return {width,height:width,pixels};
}
export function classifySites(g,hints=[]){
 const raw=circles(g),usable=[],text=[],suspects=[],crowded=new Set();
 for(const p of raw){
  const {sides,edge}=context(g,p);
  if(sides)crowded.add(p);
  if(sides===2&&edge<29||sides&&hints.some(q=>q.ocr&&near(p,q,.8))){
   text.push(p);continue;
  }
  if(sides&&edge<31)suspects.push(p);
  usable.push(p);
 }
 // Several adjacent apparent options touching neighbouring strokes are a
 // text baseline. Avoid penalizing tightly spaced numerical columns.
 const rows=rowCandidates(usable),line=new Set();
 for(const row of rows){
  if(row.dx<3.10*row.r||row.points.filter(p=>crowded.has(p)).length<3)continue;
  for(const p of row.points)if(crowded.has(p))line.add(p);
 }
 const inRow=new Set(rows.flatMap(r=>r.points));
 return {raw,usable:usable.filter(p=>!line.has(p)),text:[...text,...line],suspects:suspects.filter(p=>inRow.has(p)&&!line.has(p))};
}
export async function contextualPage(g,signal,counts,start=startGlyphResearch){
 const a=classifySites(g);
 // Restrict OCR to ambiguous shapes that could actually enter a row.
 const targets=a.suspects.slice(0,36);
 if(targets.length){
  let job;
  try{
   job=start(signal);
   const out=await job.readRaw(targets.map(p=>crop(g,p)));
   counts.ocrChecked+=targets.length;
   for(const [i,v] of out.entries()){
    // An O, zero or filled circle is ambiguous even at high confidence.
    if(v?.status==='glyph'&&/^[a-z]$/i.test(v.glyph)&&!/^o$/i.test(v.glyph)&&v.score>=.90){
     targets[i].ocr=true;a.text.push(targets[i]);counts.ocrRejected++;
    }
   }
   a.usable=a.usable.filter(p=>!a.text.includes(p));
  }catch{signal.throwIfAborted();counts.ocrUnavailable++;}
  finally{job?.close();}
 }
 return a;
}

function gridTransform(src,dst){
 const pairs=[];
 for(const [i,grid] of src.nr.entries())for(let j=2;j<grid.length;j++){
  pairs.push({row:i+'-'+Math.floor((j-2)/4),from:grid[j],to:dst.nr[i][j]});
 }
 const r=dst.nr[0][2].radius;
 const fit=fitGridAffine(pairs,{tolerance:.42*r});
 return fit.status==='fit'&&fit.heldOut.rms<.3*r&&fit.inliers>=.95*pairs.length?fit.matrix:null;
}
// An independently aligned digit lattice can locate a lost row. Every
// restored row needs physical support in the destination, including the
// missing outline. Never delete a complete competing row to force a fit.
function restore(src,dst,points,m,verify){
 const used=new Set(dst.nr.flat()),matched=new Set(),mc=[];
 let restored=0;
 for(const row of src.mc){
  const pred=row.map(p=>({...applyAffine(m,p),radius:p.radius*Math.hypot(m[0],m[3])}));
  const options=dst.mc.filter(r=>near(r[0],pred[0],.88));
  if(options.length>1)return {reason:'competing-row'};
  if(options.length){
   const r=options[0];
   if(matched.has(r)||r.length!==row.length||r.some((p,j)=>!near(p,pred[j],.88)))return {reason:'row-conflict'};
   mc.push(r);matched.add(r);r.forEach(p=>used.add(p));continue;
  }
  const recovered=[];
  for(const p of pred){
   const hits=points.filter(q=>near(q,p,.68)&&Math.abs(q.radius-p.radius)<.32*p.radius);
   if(hits.length>1||used.has(hits[0]))return {reason:'ambiguous-site'};
   const q=hits[0]??{...p,projected:true};
   used.add(q);recovered.push(q);
  }
  if(recovered.filter(q=>q.projected).length>1||recovered.some(q=>q.projected&&!verify(q)))
   return {reason:'missing-evidence'};
  mc.push(recovered);restored++;
 }
 if(matched.size!==dst.mc.length)return {reason:'unmatched-row'};
 return {layout:{mc,nr:dst.nr},restored};
}
export function reconcile(key,student,kp,pool,keyGray,pages,excluded=[]){
 const details={};
 const fail=reason=>({reason,details});
 if(!key||!student)return fail('competing-layout');
 if(!key.mc.length||!student.mc.length)return fail('no-mc');
 if(key.nr.length!==student.nr.length)return fail('nr-count');
 if(key.mc.length!==student.mc.length){
  if(key.nr.length<2)return fail('mc-count');
  const keyLost=key.mc.length<student.mc.length;
  const [a,b]=keyLost?[student,key]:[key,student];
  if(a.mc.length-b.mc.length>Math.ceil(.2*a.mc.length))return fail('mc-count');
  const m=gridTransform(a,b);
  if(!m)return fail('nr-registration');
  const verify=keyLost?p=>!excluded.some(q=>near(q,p,.8))&&rim(keyGray,p)>=22:p=>pages.filter(row=>row.some(q=>near(q,p,.8)&&Math.abs(q.radius-p.radius)<.32*p.radius)).length>=Math.max(3,Math.ceil(.45*pages.length));
  const result=restore(a,b,keyLost?kp:pool,m,verify);
  if(result.reason)return fail(result.reason);
  if(keyLost)key=result.layout;else student=result.layout;
  details.restored=result.restored;
 }
 const fit=pairLayouts(key,student,details);
 return fit?{key,student,fit,details,reason:'paired'}:fail(details.reason??'fit-failed');
}
export function auditView(g,record,view){
 const sites=record?.sites??[];
 if(view==='accepted')return {sites,label:record?.mode??'No paired sites',rejections:[]};
 const a=classifySites(g,record?.hints);
 const selected=p=>sites.find(q=>near(p,q,.65));
 const unselected=a.raw.filter(p=>!selected(p));
 const rejections=unselected.map(p=>({...p,reason:a.text.includes(p)?'text':record?.complete?'outside layout':'unpaired'}));
 const shown=view==='raw'?a.raw:rejections;
 return {sites:shown.map(p=>({...p,kind:selected(p)?.kind??'candidate'})),label:view==='raw'?'Raw candidates':'Rejected or unpaired',rejections};
}
