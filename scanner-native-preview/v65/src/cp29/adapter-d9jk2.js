// CP29 application boundary. Never silently fall back to Established.
import {createMarkerlessProfile,intersects} from '../profile-authoring.js';
import {invertProjective} from '../projective.js';
import {toGrayImage} from '../omr-image.js';
import {choiceObservabilityForSlot} from '../scanner-observability-v24.js';
import {promoteScannerMc,compareScannerNumerical,selectOperationalScannerNr} from '../marks-d9jk2.js';
const version='cp29-reference-1';
export const candidateMode=()=>true; // Alberta scanner development test
export const binding=p=>JSON.stringify([p.id,p.revision,p.page,p.components,p.writingBoxes??null]);
export const storageKey=p=>'cp29:'+binding(p);
// Discovery can split one physical MC column into several authoring blocks.
// Reassemble only demonstrably adjacent fragments for the engine's existing
// held-out-row geometry check. Do not change the teacher's profile, IDs,
// bubble coordinates, answer order, exclusions, or acceptance policy.
function mcRegistrationBlocks(p,{smallMc=false}={}){
 const blocks=p.components;
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const y=i=>mean(i.choices.map(c=>c.y));
 const sorted=b=>[...b.items].sort((a,b)=>y(a)-y(b));
 const union=(a,b)=>{const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,width:Math.max(a.x+a.width,b.x+b.width)-x,height:Math.max(a.y+a.height,b.y+b.height)-y};};
 const number=i=>/^MC([1-9][0-9]*)$/.exec(i.id)?.[1];
 const compatible=(a,b)=>{
  // Mixed-choice rows may share a physical column, but only when the
  // shorter row's entire symbol mapping is corroborated by the longer row.
  const [short,long]=a.choices.length<=b.choices.length?[a,b]:[b,a];
  return short.choices.length>=2&&short.choices.every(c=>{
   const d=long.choices.find(q=>q.symbol===c.symbol);
   return d&&Math.abs(c.x-d.x)<=Math.min(c.radius,d.radius)&&Math.max(c.radius,d.radius)<=1.6*Math.min(c.radius,d.radius);
  });
 };
 const pitch=b=>{const rows=sorted(b);return rows.slice(1).map((r,i)=>y(r)-y(rows[i]));};
 const mc=blocks.filter(b=>b.kind==='mc');
 // Build adjacency only across physically aligned consecutive rows, with
 // spacing corroborated by a multi-row fragment on at least one side.
 const adjacent=(a,b)=>{
  const ar=sorted(a),br=sorted(b),last=ar.at(-1),first=br[0];
  const n=number(last),m=number(first);
  if(!n||!m||Number(m)!==Number(n)+1||!compatible(last,first))return false;
  const gap=y(first)-y(last),steps=[...pitch(a),...pitch(b)].sort((x,y)=>x-y);
  if(!steps.length||steps.some(s=>s<=0))return false;
  const typical=steps[Math.floor(steps.length/2)];
  if(gap<.55*typical||gap>1.65*typical)return false;
  const bounds=union(a.bounds,b.bounds);
  if(blocks.some(c=>c!==a&&c!==b&&intersects(c.bounds,bounds))||(p.exclusions??[]).some(c=>intersects(c,bounds)))return false;
  return true;
 };
 // ITA: a chain of individually authored rows can corroborate its own
 // physical pitch. The chain must contain at least two independently
 // measured nominal intervals; one double-height gap is not a missing
 // question when printed identities remain consecutive. No virtual rings.
 const singletonEdges=new Map(mc.map(b=>[b,new Set()]));
 if(smallMc){
  const singles=mc.filter(b=>b.items.length===1&&number(b.items[0])&&b.items[0].choices.length>=4&&b.items[0].choices.every(c=>c.provenance!=='inferred'));
  const ids=new Map(singles.map(b=>[Number(number(b.items[0])),b]));
  const horizontal=i=>{const xs=i.choices.map(c=>c.x).sort((a,b)=>a-b);return (xs.at(-1)-xs[0])/(xs.length-1);};
  const successor=new Map(),predecessor=new Map();
  for(const a of singles){
   const i=a.items[0],b=ids.get(Number(number(i))+1),j=b?.items[0];
   if(!j||i.choices.length!==j.choices.length||i.choices.some((c,k)=>c.symbol!==j.choices[k].symbol)||!compatible(i,j))continue;
   const gap=y(j)-y(i),h=Math.min(horizontal(i),horizontal(j));
   if(h<=0||gap<Math.max(i.bounds.height,j.bounds.height)||gap>4*h)continue;
   const bounds=union(a.bounds,b.bounds);
   if(blocks.some(c=>c!==a&&c!==b&&intersects(c.bounds,bounds))||(p.exclusions??[]).some(c=>intersects(c,bounds)))continue;
   successor.set(a,b);predecessor.set(b,a);
  }
  for(const start of singles.filter(b=>!predecessor.has(b))){
   const chain=[start];while(successor.has(chain.at(-1)))chain.push(successor.get(chain.at(-1)));
   if(chain.length<3)continue;
   const rows=chain.map(b=>b.items[0]),gaps=rows.slice(1).map((r,i)=>y(r)-y(rows[i]));
   const smallest=Math.min(...gaps),nominal=gaps.filter(g=>Math.abs(g-smallest)<=.15*smallest);
   if(nominal.length<2)continue;
   const typical=mean(nominal);
   if(gaps.some(g=>Math.min(Math.abs(g-typical),Math.abs(g-2*typical))>.18*typical))continue;
   // Reject bends in a nominal column, while admitting mild rectification
   // drift. Require each symbol to follow a single straight x-versus-y trend.
   const ys=rows.map(y),ym=mean(ys),variance=ys.reduce((s,v)=>s+(v-ym)**2,0);
   if(!variance||rows[0].choices.some((_,k)=>{
    const xs=rows.map(r=>r.choices[k].x),xm=mean(xs),slope=xs.reduce((s,x,j)=>s+(x-xm)*(ys[j]-ym),0)/variance;
    return Math.abs(slope)>.12||rows.some((r,j)=>Math.abs(xs[j]-xm-slope*(ys[j]-ym))>Math.min(1.5,.5*r.choices[k].radius));
   }))continue;
   const bounds=chain.map(b=>b.bounds).reduce(union),members=new Set(chain);
   if(blocks.some(b=>!members.has(b)&&intersects(b.bounds,bounds))||(p.exclusions??[]).some(b=>intersects(b,bounds)))continue;
   for(let k=1;k<chain.length;k++)singletonEdges.get(chain[k-1]).add(chain[k]);
  }
 }
 const connected=(a,b)=>adjacent(a,b)||singletonEdges.get(a).has(b);
 const edges=new Map(mc.map(b=>[b,new Set()]));
 for(const a of mc)for(const b of mc)if(a!==b&&connected(a,b)){edges.get(a).add(b);edges.get(b).add(a);}
 // The frozen model needs eight independent supporting sites after
 // holding out ANY whole row, not merely two nominal questions.
 const enough=rows=>rows.length>=2&&rows.reduce((n,r)=>n+r.choices.length,0)-Math.max(...rows.map(r=>r.choices.length))>=8;
 const consumed=new Set(),replacements=new Map();
 for(const seed of mc.filter(b=>!enough(b.items))){
  if(consumed.has(seed))continue;
  const group=new Set([seed]),queue=[seed];
  while(queue.length){for(const b of edges.get(queue.shift()))if(!group.has(b)){group.add(b);queue.push(b);}}
  const members=[...group].sort((a,b)=>y(sorted(a)[0])-y(sorted(b)[0]));
  const rows=members.flatMap(sorted);
  const bounds=members.map(b=>b.bounds).reduce(union);
  // Reject ambiguous branching, gaps in identity, intervening/excluded
  // content, or insufficient neighbours. The engine still validates the
  // resulting geometry against the actual blank and each captured sheet.
  if(smallMc&&members.length===1&&seed.items.length===2&&seed.items.every(i=>i.choices.length>=4)){
   replacements.set(seed,{...seed,smallMc:true});consumed.add(seed);continue;
  }
  if(!enough(rows)||rows.length>64||members.some((b,i)=>i>0&&!connected(members[i-1],b))||
     rows.some((r,i)=>i>0&&(!compatible(rows[i-1],r)||!number(r)||Number(number(r))!==Number(number(rows[i-1]))+1))||
     blocks.some(b=>!group.has(b)&&intersects(b.bounds,bounds))||(p.exclusions??[]).some(b=>intersects(b,bounds)))
   throw Error('Could not save the layout. An isolated MC row or undersized MC block ('+seed.items.map(i=>i.id).join(', ')+') could not be aligned. Check those bubbles and the neighbouring rows, or try a straighter blank photo.');
  const first=members[0];
  replacements.set(first,{...first,bounds,items:rows});
  for(const b of members)consumed.add(b);
 }
 return blocks.flatMap(b=>replacements.has(b)?[replacements.get(b)]:consumed.has(b)?[]:[b]);
}
export function prepareComponents(profile,{smallMc=true,allowMissingWritingBoxes=false,nativeScanner=false}={}){
 const p=createMarkerlessProfile(profile);
 const {width,height,orientation}=p.page;
 const landscape=orientation==='landscape';
 if(!nativeScanner&&(width!==(landscape?792:612)||height!==(landscape?612:792)))throw Error('CP29 supports Letter photo templates only.');
 return mcRegistrationBlocks(p,{smallMc}).flatMap(b=>{
  if(b.kind==='mc'){
   if(b.items.length<2)throw Error('CP29 needs multiple MC rows per block. Combine the rows or use Established.');
   return [b];
  }
  return b.items.map(i=>{
   if(i.slots.some(s=>!Array.from('0123456789').every(d=>s.choices.some(c=>c.symbol===d))||s.choices.some(c=>!/^([0-9]|\.)$/.test(c.symbol))))throw Error('CP29 supports Alberta-style four-position NR grids only.');
   const boxes=i.slots.map(s=>p.writingBoxes?.[s.id]);
   const complete=boxes.every(Boolean);
   if(!complete&&!allowMissingWritingBoxes)throw Error('CP29 needs all four writing-box locations for '+i.id+'. Use a clearer blank or correct the template.');
   const writingBoxes=complete?boxes.map(q=>({x:q.x-.35,y:q.y-.35,width:q.width+.7,height:q.height+.7})):[];
   return {...b,id:b.id+'::'+i.id,bounds:i.bounds,items:[i],writingBoxes};
  });
 });
}
export function createEnrollment(engine,profile,reference,options){
 const components=prepareComponents(profile,options);
 const model=engine.enroll({reference:reference.image,corners:reference.corners,referenceMatrix:reference.matrix,components});
 if(model.tiles.length<6||new Set(model.tiles.map(t=>t.band)).size<2)throw Error('CP29 needs more distinct printed content outside the response bubbles.');
 const check=engine.recognize(model,reference.image,{corners:reference.corners,handwriting:false});
 if(check.status!=='research-read'){
  const failures=(check.provenance?.geometry??[]).filter(g=>!g.available||g.unobserved.length||g.displaced.length).map(g=>{
   const block=components.find(b=>b.id===g.id);
   const label=block?.items.map(i=>i.id).join(', ')??g.id;
   const rows=[...new Set([...g.unobserved,...g.displaced])].map(i=>{const r=g.rows[i];return r?String(i+1)+' ('+r.strong+'/'+r.expected+' observed, '+(r.baseSupported??0)+' cross-validated)':String(i+1);});
   return label+': '+(g.reason??'rows '+rows.join(', '));
  });
  throw Error('CP29 blank validation failed: '+check.reason+(failures.length?' — '+failures.join('; '):'')+'. Check the template and its corners.');
 }
 return {version,binding:binding(profile),model};
}
function failure(image,p,reason,details){
 return {captureId:image.id,profile:{id:p.id,revision:p.revision},algorithmVersion:'cp29-reference-1',thresholdVersion:'cp28-fixed-0.95',registrationThresholdVersion:'cp28-geometry',status:'retake',registration:{status:'retake',strategy:'cp29',reasons:[reason],canSetCorners:!['batch-not-confirmed','cp29-reference-required','cp29-mapping-error'].includes(reason),...details},items:[]};
}
export function prepareScannerBlank(engine,profile,envelope,image,corners){
 if(envelope?.version!==version||envelope.binding!==binding(profile))throw Error('Confirm the assessment layout before adding a scanner blank.');
 const q=engine.recognize(envelope.model,image,{corners,scannerPdf:true,measureBlank:true});
 if(q.status!=='research-read')throw Error('Scanner blank does not align with this assessment ('+q.reason+').');
 const ink=q.blankControl.flatMap(pose=>Object.values(pose).flat());
 if(q.items.some(item=>!item.observability.every(group=>group.every(Boolean)))||
    ink.some(mark=>!Number.isFinite(mark.scalar)||Math.abs(mark.scalar)>.15)){
  throw Error('The scanner blank has marks or unreadable bubbles. Use an unmarked scan of this assessment.');
 }
 if(q.items.some(item=>!item.review&&item.answer!==null&&item.answer.trim())){
  throw Error('The scanner blank contains an apparent answer. Use an unmarked scan.');
 }
 return q.blankControl;
}
export function readCandidate(engine,profile,envelope,image,options={}){
 if(options.batch?.profileId!==profile.id||options.batch?.revision!==profile.revision)return failure(image,profile,'batch-not-confirmed');
 if(envelope?.version!==version||envelope.binding!==binding(profile))return failure(image,profile,'cp29-reference-required');
 try{
  const scannerPdf=options.scannerPdf===true,allowPartialKey=options.allowPartialKey===true;
  const studentCapture=options.studentMarking===true&&!allowPartialKey?(scannerPdf?'scanner':'photo'):null;
  const handwriting=options.handwritingShadow===true&&studentCapture==='scanner'&&!options.nrWitnessOnly;
  const recognitionOptions={corners:options.corners??null,handwriting,inspectInk:handwriting&&options.inspectInk===true,allowPartialKey,
   scannerPdf,scannerKeyPaperCorners:scannerPdf&&allowPartialKey?options.scannerKeyPaperCorners??null:null,
   studentCapture,scannerBlank:scannerPdf&&!allowPartialKey?options.scannerBlank??null:null};
  let q;
  try { q=engine.recognize(envelope.model,image,recognitionOptions); }
  catch(error) {
   if(!handwriting)throw error;
   q=engine.recognize(envelope.model,image,{...recognitionOptions,handwriting:false});
  }
  if(q.status!=='research-read'){
   const components=envelope.model.components;
   const outlines=(q.provenance?.geometry??[]).filter(g=>!g.available||g.unobserved.length||g.displaced.length).map(g=>{
    const block=components.find(b=>b.id===g.id);
    return {
     questions:block?.items.map(item=>item.id)??[],
     reason:g.reason,
     rows:[...new Set([...g.unobserved,...g.displaced])].map(row=>{
      const evidence=g.rows.find(r=>r.row===row);
      return {row:row+1,expected:evidence?.expected,observed:evidence?.strong,verified:evidence?.baseSupported,displaced:g.displaced.includes(row)};
     }),
    };
   });
   const e=q.provenance?.expected,g=q.provenance?.geometry??[];
   const registrationEvidence={print57:e?.print57,local:e?.local,tiles:e?.total??0,matched:e?.matched??0,missing:e?.missing??0,contradicted:e?.contradicted??0,bands:e?.bands?.length??0,loss:Number.isFinite(e?.loss)?e.loss:null,unobserved:g.reduce((n,b)=>n+(b.unobserved?.length??0),0),displaced:g.reduce((n,b)=>n+(b.displaced?.length??0),0),unavailable:g.filter(b=>!b.available).length};
   return failure(image,profile,q.reason??'cp29-engine-error',{diagnostics:{cp29Outlines:outlines,registrationEvidence}});
  }
  const byId=new Map(q.items.map(i=>[i.id,i]));
  const original=profile.components.flatMap(b=>b.items);
  if(byId.size!==original.length||q.items.length!==original.length||original.some(i=>!byId.has(i.id)))return failure(image,profile,'cp29-mapping-error');
  let scannerGray=null;
  if(scannerPdf&&studentCapture==='scanner'){try{scannerGray=toGrayImage(image);}catch{}}
  let items=original.map(i=>{
   const v=byId.get(i.id),review=v.review;
   if(typeof review!=='boolean'||!Number.isFinite(v.p)||v.p<0||v.p>1)throw Error('Invalid response confidence');
   const rawText=review?null:v.answer;
   const trace={unobservable:v.observability?.some(g=>g.some(x=>x===false))===true,lowConfidence:v.p<.95,faint:v.reviewCause==='Faint ink or erasure. Check the original mark.',exceptionDominant:Number.isFinite(v.exception)&&v.exception>.5,invalidFormatDominant:Number.isFinite(v.invalid)&&v.invalid>.5};
   if(i.kind==='mc'&&Array.isArray(v.poses)&&v.poses.length===2){
    const a=v.poses.map(p=>p.indexOf(Math.max(...p)));trace.poseDisagreement=a[0]!==a[1];trace.multiple=a.some((x,j)=>x===v.poses[j].length-1);
   }else if(i.kind==='nr'&&Array.isArray(v.poses)&&v.poses.length===2){trace.poseDisagreement=v.poses[0].best!==v.poses[1].best;}
   const fields={id:i.id,kind:i.kind,bounds:i.bounds,rawText,review,confidence:v.p,reasons:review?[v.reviewCause??'cp29-uncertain']:[],recognitionTrace:trace};
   const choices=(group,index)=>{const flags=choiceObservabilityForSlot(v.observability?.[index],v.choiceObservability?.[index],group.choices.length);return group.choices.map((c,j)=>{
    const evidence=v.evidence[index][j];if(evidence.symbol!==c.symbol)throw Error('Choice mismatch');
    return {symbol:c.symbol,score:null,evidence:{source:evidence.source,sourceRadius:evidence.sourceRadius,observable:typeof v.observability?.[index]?.[j]==='boolean'?v.observability[index][j]:null,choiceObservable:flags?.[j]??null}};
   });};
   if(i.kind==='mc'){
    if(rawText!==null&&!i.choices.some(c=>c.symbol===rawText))throw Error('Unknown MC answer');
    const inferred=review&&i.choices.some(c=>c.symbol===v.inferred)?v.inferred:undefined;
    const primary={...fields,status:review?'ambiguous':rawText===null?'blank':'single',symbol:rawText,choices:choices(i,0),
     ...(inferred?{inferred,reasons:[v.reviewCause??'Possible double mark. Darker choice used provisionally.']}:{})};
    if(scannerPdf&&studentCapture==='scanner')return promoteScannerMc(scannerGray,i,primary);
    return primary;
   }
   if(!review&&(typeof rawText!=='string'||rawText.length!==4))throw Error('Invalid NR result');
   const slots=i.slots.map((s,j)=>{
    const symbol=review||rawText[j]===' '?null:rawText[j];if(symbol!==null&&!s.choices.some(c=>c.symbol===symbol))throw Error('Unknown NR symbol');
    return {id:s.id,symbol,status:review?'ambiguous':symbol===null?'blank':'single',review,reasons:fields.reasons,choices:choices(s,j)};
   });
   return {...fields,status:review?'ambiguous':rawText==='    '?'blank':'single',slots};
  });
  if(scannerPdf&&studentCapture==='scanner'&&!options.nrWitnessOnly){
   try{if(!scannerGray)throw Error('Scanner image unavailable');items=compareScannerNumerical(scannerGray,original,items,options.nrWitnessBank??[],options.nrExcludePage??null,{promote:true});}
   catch{items=items.map(i=>i.kind==='nr'?selectOperationalScannerNr(i,null,null,null):i);}
  }
  if(handwriting)items=items.map(i=>i.kind==='nr'?{...i,handwritingObservation:byId.get(i.id)?.handwriting??null}:i);
  const registration={print57:q.print57??q.provenance?.expected?.print57,local:q.provenance?.expected?.local,status:'registered',strategy:'cp29',reasons:[],pageToSource:q.pageToSource,sourceToPage:invertProjective(q.pageToSource),corners:q.corners,cornerPath:q.scannerAligned?'scanner-print':options.scannerPdf?'pdf-page':options.corners?'manual-corners':'page-edges'};
  if(q.keyReview){
   if(options.allowPartialKey!==true)return failure(image,profile,'printed-content');
   return {...failure(image,profile,'unused'),status:'partial',items,registration:{...registration,status:'partial',
    authorization:'key-provisional-review',reasons:['outside-response-print'],canSetCorners:true}};
  }
  return {...failure(image,profile,'unused'),status:'read',items,registration};
 }catch{return failure(image,profile,'cp29-engine-error');}
}

export const scannerRecognitionRevision='D9k4s-v22';
