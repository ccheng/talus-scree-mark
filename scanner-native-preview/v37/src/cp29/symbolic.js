import {validNR} from './nr-grammar.js';
import * as L from '../psa-nr/semantic-lattice.js';
import * as C from '../psa-nr/semantic-corrective.js';
import * as structure from '../psa-nr/semantic-structure.js';
import {hog324} from '../psa-nr/hog.js';
import {infer} from '../cpas-recognition/digit-cnn.js';
import {classifyHandwriting} from '../cpas-recognition/handwriting.js';
import {verifiedAsset,json,floats,loadVerifiedHandwriting} from './assets.js';
const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
export async function loadSymbolic(load){
 const bank=floats(await verifiedAsset(load,'psa-mc/glyph-bank.f32','7d41987761e78fd7f5ac597d2b80537630b4afe7ff9d3ed8dcc02ba82c83cf8b'));
 const labels=json(await verifiedAsset(load,'psa-mc/glyph-bank.json','82d02d2b2a97ad67d2d66e9b085a878ed7829396040606229f514177e5cd0ba4')).labels;
 const {gate,weights}=await loadVerifiedHandwriting(load);
 return {L,C,structure,classify:L.createClassifier({hog324,infer,weights,bank,labels}),hand:paper=>classifyHandwriting(paper,gate,weights)};
}
const raster=im=>Uint8Array.from(im.pixels,v=>Math.round(255*v));
function crop(im,block,S,sample){
 const boxes=block.writingBoxes,cs=block.items[0].slots.flatMap(s=>s.choices),left=Math.max(0,Math.floor(Math.min(boxes[0].x,...cs.map(c=>c.x-c.radius))*S-8)),top=Math.max(0,Math.floor(Math.min(boxes[0].y,...cs.map(c=>c.y-c.radius))*S-8)),right=Math.min(im.width,Math.ceil(Math.max(boxes.at(-1).x+boxes.at(-1).width,...cs.map(c=>c.x+c.radius))*S+8)),bottom=Math.min(im.height,Math.ceil(Math.max(...cs.map(c=>c.y+c.radius))*S+8)),w=right-left,h=bottom-top;
 return {w,h,left,top,im:Uint8Array.from({length:w*h},(_,i)=>Math.round(255*sample(im,left+i%w,top+Math.floor(i/w))))};
}
// Free semantic discovery is evaluated separately on the enrolled blank crop.
export function discovery(ref,block,S,E,api){
 const q=crop(ref,block,S,E.sample),g=api.L.locateDigits(q.im,q.w,q.h,api.classify),grid=api.L.reconstructWithConsensus(g,q.w,q.h);
 const z=api.structure.corroborateStructure(q.im,q.w,q.h,grid);
 let rms=null;
 if(grid.centers){const actual=Array.from({length:40},(_,i)=>block.items[0].slots[i%4].choices.find(c=>c.symbol===String(Math.floor(i/4))));rms=Math.sqrt(mean(grid.centers.map(([x,y],i)=>(x+q.left-actual[i].x*S)**2+(y+q.top-actual[i].y*S)**2)));}
 return {id:block.id,glyphs:g.length,status:grid.status,reason:grid.reason??null,matched:grid.matched??0,headerVerified:z.headerVerified??false,decimalSupported:z.decimalSupported??false,rms};
}
function edges(block,S){
 const boxes=block.writingBoxes;
 if(!boxes.length)return [];
 const a=boxes[0],b=boxes.at(-1);
 return [[a.x,a.y,b.x+b.width,a.y],[a.x,a.y+a.height,b.x+b.width,a.y+a.height],...boxes.map(q=>[q.x,q.y,q.x,q.y+q.height]),[b.x+b.width,b.y,b.x+b.width,b.y+b.height]].map(v=>v.map(x=>x*S));
}
function lineSupport(im,line,predict,sample){
 const [x,y,u,v]=line,vertical=x===u;
 const points=Array.from({length:31},(_,i)=>{const f=(i+1)/32,a=x+f*(u-x),b=y+f*(v-y),t=predict(a,b);return [a+t.dx,b+t.dy];});
 const q=points.map(([a,b])=>Math.max(...[-2,-1,0,1,2].map(o=>{const x=a+(vertical?o:0),y=b+(vertical?0:o),p=sample(im,x,y);return Math.min(sample(im,x+(vertical?4:0),y+(vertical?0:4)),sample(im,x-(vertical?4:0),y-(vertical?0:4)))-p;})));
 return mean(q.map(v=>Number(v>.10)));
}
function glyphObservation(im,rasterImage,c,xy,api){
 const r=c.radius,obs=api.C.extractInterior(rasterImage,im.width,im.height,[xy[0],xy[1],r,r],api.classify);
 if(!obs)return null;
 const g=obs.glyph,qualified=g[6]>=.09&&g[4]===g[7]&&g[8]>0;
 return {digit:String(g[4]),hogMargin:g[6],cnn:g[7],cnnMargin:g[8],qualified};
}
export function enrollSymbolic(ref,block,S,E,api,rasterRef){
 const zero=()=>({dx:0,dy:0}),lines=edges(block,S).map(line=>({line,support:lineSupport(ref,line,zero,E.sample)}));
 const glyphs=block.items[0].slots.flatMap((sl,col)=>sl.choices.filter(c=>c.symbol!=='.').map(c=>{const v={...c,x:c.x*S,y:c.y*S,radius:c.radius*S};return {c:v,col,observed:glyphObservation(ref,rasterRef,v,[v.x,v.y],api)};}));
 return {lines,glyphs};
}
export function inspectSymbolic(ref,p,block,geo,enrolled,S,E,api,rasterPhoto,inspectInk=false){
 const pred=geo.predict,lines=enrolled.lines.map(({line,support})=>({reference:support,completed:lineSupport(p,line,pred,E.sample)}));
 const failures=lines.filter(q=>q.reference>=.60&&q.completed<.40).length,qualified=lines.filter(q=>q.reference>=.60).length;
 const glyphs=enrolled.glyphs.map(({c,col,observed})=>{const t=pred(c.x,c.y),photo=glyphObservation(p,rasterPhoto,c,[c.x+t.dx,c.y+t.dy],api);
  const referenceOK=observed?.qualified&&observed.digit===c.symbol;
  return {col,expected:c.symbol,reference:observed,photo,state:!referenceOK||!photo?.qualified?'unknown':photo.digit===c.symbol?'supported':'contradicted'};
 });
 const byRow=Object.fromEntries(Array.from({length:10},(_,i)=>[i,glyphs.filter(g=>g.expected===String(i)&&g.state==='contradicted').length]));
 const contradictGlyph=Object.values(byRow).some(n=>n>=3),contradictLine=qualified>=5&&failures>=2;
 const hand=typeof api.hand==='function'?block.writingBoxes.map(box=>[0,1,2].map(k=>{
  try {
  // Third sampling hypothesis uses the registered page pose without local warp.
  const model=k===2?()=>({dx:0,dy:0}):geo.models[k===0?geo.degree-1:2-geo.degree]??pred;
  const paper=Float32Array.from({length:38*38},(_,i)=>{const x=(box.x+box.width*(i%38+5.5)/48)*S,y=(box.y+box.height*(Math.floor(i/38)+5.5)/48)*S,t=model(x,y);return E.sample(p,x+t.dx,y+t.dy);});
  if(!paper.every(Number.isFinite))return null;
  const sorted=Array.from(paper).sort((a,b)=>a-b),background=sorted[Math.floor(sorted.length*.9)],ink=Array.from(paper,v=>Number(background-v>.18));
  const edge=ink.filter((_,i)=>i%38<4||i%38>=34||Math.floor(i/38)<4||Math.floor(i/38)>=34);
  let classification=null;try{classification=api.hand(paper);}catch{}
  let weighted=null,central=null,residualBlank=null,inkInspection=null;
  const rectangle=k<2?[.8,.9].map(scale=>{
   const coords=i=>[(box.x+box.width*(.5+scale*((i%38+.5)/38-.5)))*S,(box.y+box.height*(.5+scale*((Math.floor(i/38)+.5)/38-.5)))*S];
   const c=model((box.x+box.width/2)*S,(box.y+box.height/2)*S);
   // Reject if local warp variation could consume the unused edge margin.
   const margin=(1-scale)*Math.min(box.width,box.height)*S/2;
   const cornerDrift=[0,37,1406,1443].map(i=>{const [x,y]=coords(i),v=model(x,y);return Math.hypot(v.dx-c.dx,v.dy-c.dy);});
   if(!cornerDrift.every(v=>Number.isFinite(v)&&v<margin))return null;
   const a=Float32Array.from({length:1444},(_,i)=>{const [x,y]=coords(i);return E.sample(p,x+c.dx,y+c.dy);});
   const b=Float32Array.from({length:1444},(_,i)=>{const [x,y]=coords(i);return E.sample(ref,x,y);});
   if(scale===.9){weighted=rectangleWeightedInk(a,b);central=rectangleCentralInk(a,b);residualBlank=rectangleResidualBlank(a,b);if(inspectInk&&residualBlank?.preliminary&&!residualBlank.blank)inkInspection=inkComponentInspection(a,b);}
   return rectangleInk(a,b,scale);
  }):null;
  return {...classification,rectangle,weighted,central,residualBlank,inkInspection,crop:{background,inkFraction:mean(ink),edgeInkFraction:mean(edge)},tinyPaper:k<2?Uint8Array.from(paper,v=>Math.round(255*Math.max(0,Math.min(1,v)))):null};
  } catch { return null; } // Optional handwriting must not invalidate bubble registration.
 })):[];
 return {id:block.items[0].id,lines,qualified,failures,contradictLine,glyphs,byRow,contradictGlyph,hand};
}
export function summarizeHandPose(p){
 if(!p||!p.probabilities)return null;
 const ranked=Object.entries(p.probabilities).filter(([s,v])=>/^(?:[0-9.]|blank|other)$/.test(s)&&Number.isFinite(v)&&v>=0&&v<=1).sort((a,b)=>b[1]-a[1]);
 if(ranked.length!==13)return null;
 const [[label,confidence],[runnerUp,runnerConfidence]]=ranked;
 const crop=Object.fromEntries(['background','inkFraction','edgeInkFraction'].filter(k=>Number.isFinite(p.crop?.[k])&&p.crop[k]>=0&&p.crop[k]<=1).map(k=>[k,p.crop[k]]));
 return {label,confidence,runnerUp,runnerConfidence,crop};
}
export function handPolicy(q,item,evidence){
 // Handwriting never substitutes for bubbles. Agreement-only rescue is
 // explicitly experimental, and requires strong independent bubble support.
 const obs=evidence.hand.map(pair=>{
  const [a,b]=pair;
  if(a?.confident&&b?.confident&&a.symbol===b.symbol)return {symbol:a.symbol,confidence:Math.min(a.confidence,b.confidence)};
  if(a?.gate?.blank>=.95&&b?.gate?.blank>=.95)return {symbol:' ',confidence:Math.min(a.gate.blank,b.gate.blank)};
  return {symbol:null,confidence:0};
 });
 const word=obs.map(o=>o.symbol??'?').join(''),best=q.best??q.answer,conflict=typeof best==='string'&&obs.some((o,j)=>o.symbol!==null&&o.symbol!==' '&&o.symbol!==best[j]);
 const observable=item.groups.every(g=>g.frames.every(f=>f.observable)),agree=typeof best==='string'&&validNR(word)&&word===best&&word.trim()!==''&&obs.every(o=>o.symbol!==null),samePose=q.poses?.every(p=>p.best===best);
 const veto=conflict?{...q,answer:null,review:true,reason:'writing-disagrees'}:q;
 const rescue=q.review&&observable&&samePose&&agree&&q.p>=.80&&q.exception<=.02&&q.invalid<=.10&&!conflict;
 return {obs,word,conflict,agree,poses:evidence.hand.map(pair=>pair.map(summarizeHandPose)),veto,corroborated:rescue?{...q,answer:best,review:false,reason:'experimental-handwriting-corroboration'}:veto,rescue};
}
export {raster};


// Rectangular photometry: width AND height scaled about the centre.
// Never extend beyond the writing box. Compare corresponding pixels in
// the registered reference and student, with independent raw-ink vetoes.
export function rectangleInk(sample,baseline,scale){
 if(![.8,.9].includes(scale)||sample?.length!==1444||baseline?.length!==1444||
  !Array.from(sample).every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Array.from(baseline).every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const q=a=>Array.from(a).sort((a,b)=>a-b)[1299],sbg=q(sample),rbg=q(baseline);
 const dark=Array.from(sample,v=>Math.max(0,sbg-v)),refDark=Array.from(baseline,v=>Math.max(0,rbg-v));
 const delta=dark.map((v,j)=>Math.max(0,v-refDark[j]));
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
 const fraction=(a,t)=>mean(a.map(v=>Number(v>=t)));
 const cluster=(a,t)=>{for(let y=0;y<38;y++)for(let x=0;x<38;x++){
  const i=y*38+x;if(a[i]<t)continue;
  if(x<37&&a[i+1]>=t||y<37&&a[i+38]>=t||x<37&&y<37&&a[i+39]>=t||x>0&&y<37&&a[i+37]>=t)return true;
 }return false;};
 const rawPeak=Math.max(...dark),refPeak=Math.max(...refDark),residualPeak=Math.max(...delta);
 const rawInk=mean(dark),referenceInk=mean(refDark),residualInk=mean(delta);
 // A contaminated reference is never a trusted negative witness. Raw
 // high-contrast isolated dots veto blank even if subtraction erases them.
 const qualified=sbg>=.72&&rbg>=.72&&referenceInk<=.012&&refPeak<.22&&fraction(refDark,.07)<=.025;
 const blank=qualified&&rawPeak<.19&&residualPeak<.15&&rawInk<=.012&&residualInk<=.007&&fraction(dark,.045)<=.025&&!cluster(delta,.055)&&!cluster(dark,.085);
 return {scale,qualified,blank,rawInk,referenceInk,residualInk,rawPeak,refPeak,residualPeak};
}


// v34: 0.90 rectangle with a central 0.80-equivalent region and separate
// two-pixel peripheral bands. Downweight peripheral density, NOT isolated
// dark deposits or coherent strokes. Never subtract an unexplained mark.
export function rectangleWeightedInk(sample,baseline){
 if(sample?.length!==1444||baseline?.length!==1444||
 !Array.from(sample).every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Array.from(baseline).every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const q=a=>Array.from(a).sort((a,b)=>a-b)[1299],bg=q(sample),rb=q(baseline);
 const raw=Array.from(sample,v=>Math.max(0,bg-v)),ref=Array.from(baseline,v=>Math.max(0,rb-v));
 const peripheral=i=>i%38<2||i%38>=36||Math.floor(i/38)<2||Math.floor(i/38)>=36;
 const edges=[i=>i%38<2,i=>i%38>=36,i=>Math.floor(i/38)<2,i=>Math.floor(i/38)>=36];
 // Only a long, continuous, independently present edge-parallel print
 // trace can be discounted. A short mark cannot be treated as print.
 const supported=edges.map((edge,k)=>{
  const bins=new Uint8Array(38);for(let i=0;i<1444;i++)if(edge(i)&&raw[i]>=.06&&ref[i]>=.06)bins[k<2?Math.floor(i/38):i%38]=1;
  let run=0,max=0;for(const b of bins){run=b?run+1:0;max=Math.max(max,run);}return max>=20;
 });
 const unexplained=raw.map((v,i)=>{
  // No spatial dilation: the same pixel must match the reference.
  const matched=peripheral(i)&&edges.some((edge,k)=>supported[k]&&edge(i))&&ref[i]>=.06&&Math.abs(v-ref[i])<=.035;
  // Preserve dark point veto even on a supported printed edge.
  return matched&&v<.19?Math.max(0,v-ref[i]):v;
 });
 const residual=raw.map((v,i)=>Math.max(0,v-ref[i]));
 const stat=(values,outer)=>{const a=values.filter((_,i)=>peripheral(i)===outer);return {mean:a.reduce((s,v)=>s+v,0)/a.length,peak:Math.max(...a)};};
 const c=stat(raw,false),cr=stat(ref,false),cd=stat(residual,false),e=stat(unexplained,true),er=stat(ref,true),ed=stat(residual,true);
 const connected=(values,outer,threshold)=>values.some((v,i)=>{
  if(peripheral(i)!==outer||v<threshold)return false;
  const x=i%38,y=Math.floor(i/38);
  return [[1,0],[0,1],[1,1],[-1,1]].some(([dx,dy])=>x+dx>=0&&x+dx<38&&y+dy<38&&values[i+dx+38*dy]>=threshold);
 });
 const weightedInk=(c.mean+.20*e.mean)/1.20,weightedResidual=(cd.mean+.20*ed.mean)/1.20;
 const qualified=bg>=.72&&rb>=.72&&cr.mean<=.012&&cr.peak<.22&&er.mean<=.10&&er.peak<.65;
 const centralClear=c.mean<=.012&&c.peak<.19&&cd.peak<.15&&cd.mean<=.007&&!connected(raw,false,.085)&&!connected(residual,false,.055);
 const edgeClear=e.peak<.15&&ed.peak<.15&&e.mean<=.045&&!connected(unexplained,true,.075)&&!connected(residual,true,.065);
 const blank=qualified&&centralClear&&edgeClear&&weightedInk<=.012&&weightedResidual<=.009;
 return {qualified,blank,centralClear,edgeClear,centralInk:c.mean,centralPeak:c.peak,centralResidual:cd.mean,edgeInk:e.mean,edgePeak:e.peak,edgeResidual:ed.mean,edgeReference:er.mean,weightedInk,weightedResidual,printSupported:supported.some(Boolean)};
}


// Central rectangular preliminary classification, followed by explicit
// peripheral component inspection. 0.90 aperture; 34x34 central pixels.
// Keep the v34 detector frozen. No inference uses bubble or key answers.
export function rectangleCentralInk(sample,baseline){
 if(sample?.length!==1444||baseline?.length!==1444||!Array.from(sample).every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Array.from(baseline).every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const q=a=>Array.from(a).sort((a,b)=>a-b)[1299],bg=q(sample),rb=q(baseline);
 const raw=Array.from(sample,v=>Math.max(0,bg-v)),ref=Array.from(baseline,v=>Math.max(0,rb-v));
 const outer=i=>i%38<2||i%38>=36||Math.floor(i/38)<2||Math.floor(i/38)>=36;
 const core=raw.filter((_,i)=>!outer(i)),rc=ref.filter((_,i)=>!outer(i));
 const coreInk=mean(core),corePeak=Math.max(...core);
 const qualified=bg>=.72&&rb>=.72&&mean(rc)<=.012&&Math.max(...rc)<.22;
 const preliminary=qualified&&coreInk<.012&&corePeak<.20;
 // Analyze all pixels, so a stroke crossing the central/peripheral
 // boundary cannot be suppressed by partitioning the component.
 const seen=new Uint8Array(1444);let suspicious=0,matchedPrint=0,noise=0;
 for(let i=0;i<1444;i++){
  if(seen[i]||raw[i]<.045)continue;
  const queue=[i];seen[i]=1;let peak=0,x0=38,y0=38,x1=-1,y1=-1,hasEdge=false,hasCore=false;
  for(let k=0;k<queue.length;k++){
   const j=queue[k],x=j%38,y=Math.floor(j/38);peak=Math.max(peak,raw[j]);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);hasEdge||=outer(j);hasCore||=!outer(j);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,n=u+38*v;if(u>=0&&u<38&&v>=0&&v<38&&!seen[n]&&raw[n]>=.045){seen[n]=1;queue.push(n);}}
  }
  // Isolated very faint specks are noise; even a single dark speck
  // or a coherent two-pixel stroke remains possible writing.
  if(queue.length===1&&peak<.085){noise++;continue;}
  // Only a long thin edge-parallel trace with matching reference
  // evidence at a SINGLE consistent normal shift is treated as print.
  // A compact near-edge decimal or a connected inward stroke is vetoed.
  const vertical=(x1-x0<=1)&&(x1<=1||x0>=36),horizontal=(y1-y0<=1)&&(y1<=1||y0>=36);
  const long=(vertical?y1-y0:horizontal?x1-x0:0)>=19;
  const supported=hasEdge&&!hasCore&&long&&peak<.35&&[-2,-1,0,1,2].some(d=>queue.every(j=>{
   const x=j%38+(vertical?d:0),y=Math.floor(j/38)+(horizontal?d:0);
   if(x<0||x>=38||y<0||y>=38)return false;
   const v=ref[x+38*y];return v>=.045&&Math.abs(raw[j]-v)<=.035;
  }));
  if(supported)matchedPrint++;else suspicious++;
 }
 return {qualified,preliminary,blank:preliminary&&suspicious===0,coreInk,corePeak,suspicious,matchedPrint,noise};
}


// v36: separate raw marks from reference-supported low-contrast
// components. One uniform physical policy for all four writing boxes.
export function rectangleResidualBlank(sample,baseline){
 const prior=rectangleCentralInk(sample,baseline);
 if(!prior)return null;
 const q=a=>Array.from(a).sort((a,b)=>a-b)[1299],bg=q(sample),rb=q(baseline);
 const raw=Array.from(sample,v=>Math.max(0,bg-v)),ref=Array.from(baseline,v=>Math.max(0,rb-v));
 const edge=i=>i%38<2||i%38>=36||Math.floor(i/38)<2||Math.floor(i/38)>=36;
 const seen=new Uint8Array(1444);let faintNoise=0,referenceNoise=0,print=0,unexplained=0,compactDark=0,coreStroke=0;
 for(let i=0;i<1444;i++){
  if(seen[i]||raw[i]<.045)continue;
  const a=[i];seen[i]=1;let x0=38,x1=-1,y0=38,y1=-1,peak=0,outer=true;
  for(let k=0;k<a.length;k++){
   const j=a[k],x=j%38,y=Math.floor(j/38);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);peak=Math.max(peak,raw[j]);outer&&=edge(j);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,n=u+38*v;if(u>=0&&u<38&&v>=0&&v<38&&!seen[n]&&raw[n]>=.045){seen[n]=1;a.push(n);}}
  }
  if(a.length===1&&peak<.085){faintNoise++;continue;}
  // Low-contrast residue must be present in the reference at the exact
  // pixels. Never discount compact dark deposits, even if matched.
  if(peak<.085&&a.every(j=>ref[j]>=.045&&Math.abs(raw[j]-ref[j])<=.025)){referenceNoise++;continue;}
  const vertical=outer&&x1-x0<=1&&y1-y0>=19,horizontal=outer&&y1-y0<=1&&x1-x0>=19;
  // Accept a border trace only if the ENTIRE component is geometrically
  // consistent with reference print, not merely if some pixels match.
  if((vertical||horizontal)&&peak<.35&&[-2,-1,0,1,2].some(d=>a.every(j=>{
   const x=j%38+(vertical?d:0),y=Math.floor(j/38)+(horizontal?d:0);
   return x>=0&&x<38&&y>=0&&y<38&&ref[x+38*y]>=.045&&Math.abs(raw[j]-ref[x+38*y])<=.035;
  }))){print++;continue;}
  unexplained++;if(!outer)coreStroke++;if(peak>=.085&&Math.max(x1-x0,y1-y0)<=5)compactDark++;
 }
 return {qualified:prior.qualified,preliminary:prior.preliminary,blank:prior.preliminary&&unexplained===0,coreInk:prior.coreInk,corePeak:prior.corePeak,faintNoise,referenceNoise,print,unexplained,compactDark,coreStroke};
}

export function inkComponentInspection(sample,baseline){
 if(sample?.length!==1444||baseline?.length!==1444||![...sample,...baseline].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const q=a=>Array.from(a).sort((a,b)=>a-b)[1299],bg=q(sample),rb=q(baseline);
 const raw=Array.from(sample,v=>Math.max(0,bg-v)),labels=new Uint16Array(1444),components=[];
 for(let i=0;i<1444;i++){
  if(labels[i]||raw[i]<.045)continue;
  const n=components.length+1,a=[i];labels[i]=n;let peak=0,mass=0,refMass=0,x0=38,x1=-1,y0=38,y1=-1;
  for(let k=0;k<a.length;k++){const j=a[k],x=j%38,y=Math.floor(j/38);peak=Math.max(peak,raw[j]);mass+=raw[j];refMass+=Math.max(0,rb-baseline[j]);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const u=x+dx,v=y+dy,m=u+38*v;if(u>=0&&u<38&&v>=0&&v<38&&!labels[m]&&raw[m]>=.045){labels[m]=n;a.push(m);}}
  }
  components.push({id:n,area:a.length,peak,mass,refMass,x0,x1,y0,y1});
 }
 const bytes=a=>Uint8Array.from(a,v=>Math.round(v*255));
 return {sample:bytes(sample),reference:bytes(baseline),labels,components};
}
