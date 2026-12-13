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

// v44: continuous registered raster of all four writing boxes. No
// individual box fit, ink classification, or blank qualification required.
// Exterior margins include the print around the configured inset boxes.
export function wholeHandStrips(boxes,S,model,sample,refSample,imageWidth,imageHeight){
 if(!Array.isArray(boxes)||boxes.length!==4||!Number.isFinite(S)||S<=0||
 !Number.isFinite(imageWidth)||!Number.isFinite(imageHeight)||boxes.some(b=>![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width<=0||b.height<=0))return null;
 const l=Math.min(...boxes.map(b=>b.x))*S,r=Math.max(...boxes.map(b=>b.x+b.width))*S,t=Math.min(...boxes.map(b=>b.y))*S,b=Math.max(...boxes.map(b=>b.y+b.height))*S,h=b-t,w=r-l;
 if(h<8||w/h<1.5||w/h>8||boxes.some((q,j)=>j>0&&q.x<=boxes[j-1].x))return null;
 const vertical=boxes.flatMap(q=>[q.x*S,(q.x+q.width)*S]),horizontal=boxes.flatMap(q=>[q.y*S,(q.y+q.height)*S]);
 const acquire=(margin,attenuate=false)=>{
  const m=margin*h,W=w+2*m,H=h+2*m,height=Math.min(48,Math.floor(192*H/W)),width=Math.round(height*W/H);
  if(height<8||width<8||width>192)return null;
  const pixels=new Uint8Array(width*height);let changed=0;
  for(let i=0;i<pixels.length;i++){
   const x=l-m+(i%width+.5)*W/width,y=t-m+(Math.floor(i/width)+.5)*H/height,v=model(x,y);
   if(!v||![v.dx,v.dy].every(Number.isFinite)||x+v.dx<0||y+v.dy<0||x+v.dx>=imageWidth-1||y+v.dy>=imageHeight-1)return null;
   let q=sample(x+v.dx,y+v.dy);if(!Number.isFinite(q)||q<0||q>1)return null;
   // Partial attenuation only at registered, reference-dark edge pixels.
   // Never remove an entire component or subtract interior reference writing.
   if(attenuate&&(vertical.some(a=>Math.abs(a-x)<=.075*h)||horizontal.some(a=>Math.abs(a-y)<=.075*h))){
    const z=refSample(x,y);if(!Number.isFinite(z)||z<0||z>1)return null;
    if(z<.88){const next=Math.min(1,q+Math.min(.30,.45*(1-z),.45*(1-q)));changed+=Number(next>q+.005);q=next;}
   }
   pixels[i]=Math.round(255*q);
  }
  return {pixels,width,height,sequence:true,preserveFrame:true,changed};
 };
 return {raw:acquire(.06),padded:acquire(.14),attenuated:acquire(.14,true)};
}

export function inspectSymbolic(ref,p,block,geo,enrolled,S,E,api,rasterPhoto,inspectInk=false,scanWholeStrip=false){
 const pred=geo.predict,lines=enrolled.lines.map(({line,support})=>({reference:support,completed:lineSupport(p,line,pred,E.sample)}));
 const failures=lines.filter(q=>q.reference>=.60&&q.completed<.40).length,qualified=lines.filter(q=>q.reference>=.60).length;
 const glyphs=enrolled.glyphs.map(({c,col,observed})=>{const t=pred(c.x,c.y),photo=glyphObservation(p,rasterPhoto,c,[c.x+t.dx,c.y+t.dy],api);
  const referenceOK=observed?.qualified&&observed.digit===c.symbol;
  return {col,expected:c.symbol,reference:observed,photo,state:!referenceOK||!photo?.qualified?'unknown':photo.digit===c.symbol?'supported':'contradicted'};
 });
 const byRow=Object.fromEntries(Array.from({length:10},(_,i)=>[i,glyphs.filter(g=>g.expected===String(i)&&g.state==='contradicted').length]));
 const contradictGlyph=Object.values(byRow).some(n=>n>=3),contradictLine=qualified>=5&&failures>=2;
 const studentSample=(x,y)=>E.sample(p,x,y),referenceSample=(x,y)=>E.sample(ref,x,y);
 let fittedReference=null,fittedGrids=[];
 if(typeof api.hand==='function'&&block.writingBoxes.length===4)try{
  fittedReference=fitWritingGrid(block.writingBoxes,S,()=>({dx:0,dy:0}),referenceSample);
  fittedGrids=[0,1].map(k=>fitWritingGrid(block.writingBoxes,S,geo.models[k===0?geo.degree-1:2-geo.degree]??pred,studentSample));
 }catch{}
 const hand=typeof api.hand==='function'?block.writingBoxes.map((box,j)=>[0,1,2].map(k=>{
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
  const fitted=k<2?fittedRectangleEvidence(fittedGrids[k],fittedReference,j,studentSample,referenceSample):null;
  if(inkInspection){inkInspection.fitReason=fitted?.reason??'missing';if(fitted?.qualified){const aa=sampleFittedCell(fittedGrids[k],j,studentSample),bb=sampleFittedCell(fittedReference,j,referenceSample);if(aa&&bb)inkInspection.fitted=inkComponentInspection(aa,bb);}}
  let halo=null,haloCnn=null,haloPaper=null;
  if(k<2)try{const h=haloRectangleEvidence(fittedGrids[k],fittedReference,j,studentSample,referenceSample);
   if(h){halo=h.evidence;haloPaper=Uint8Array.from(h.paper,v=>Math.round(v*255));try{haloCnn=summarizeHandPose(api.hand(h.paper));}catch{}if(inkInspection)inkInspection.halo=inkComponentInspection(h.paper,h.reference);}
  }catch{}
  let boundary=null;if(k<2)try{const g=fittedGrids[k]?.qualified?fittedGrids[k]:fitWritingGrid(block.writingBoxes,S,model,studentSample,{edgeAware:true});boundary=acquireBoundaryCell(g,fittedReference,j,studentSample,referenceSample);if(boundary)boundary.evidence.fallbackFit=!fittedGrids[k]?.qualified;}catch{}
  return {...classification,rectangle,weighted,central,residualBlank,fitted,halo,haloCnn,haloPaper,inkInspection,boundaryPaper:boundary?.paper??null,boundaryEvidence:boundary?.evidence??null,crop:{background,inkFraction:mean(ink),edgeInkFraction:mean(edge)},tinyPaper:k<2?Uint8Array.from(paper,v=>Math.round(255*Math.max(0,Math.min(1,v)))):null};
  } catch { return null; } // Optional handwriting must not invalidate bubble registration.
 })):[];
 let wholeStrips=null;if(scanWholeStrip&&typeof api.hand==='function')try{wholeStrips=[0,1].map(k=>wholeHandStrips(block.writingBoxes,S,geo.models[k===0?geo.degree-1:2-geo.degree]??pred,studentSample,referenceSample,p.width,p.height));}catch{}
 return {id:block.items[0].id,lines,qualified,failures,contradictLine,glyphs,byRow,contradictGlyph,hand,wholeStrips};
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


export function fitWritingGrid(boxes,S,model,sample,{edgeAware=false}={}){
 const fail=reason=>({qualified:false,reason});
 if(!Array.isArray(boxes)||boxes.length!==4||!Number.isFinite(S)||S<=0||boxes.some(b=>![b.x,b.y,b.width,b.height].every(Number.isFinite)||b.width*S<12||b.height*S<12))return fail('geometry');
 const a=boxes[0],z=boxes[3],pitch=Math.min(...boxes.map(b=>Math.min(b.width,b.height)*S));
 if(boxes.slice(1).some((b,j)=>Math.abs(b.x-boxes[j].x-boxes[j].width)*S>.12*pitch||Math.abs(b.y-a.y)*S>.12*pitch||Math.abs(b.height-a.height)*S>.12*pitch))return fail('geometry');
 const point=(x,y)=>{x*=S;y*=S;const p=model(x,y);return [x+p.dx,y+p.dy];};
 const boundaries=[...boxes.map(b=>[point(b.x,b.y),point(b.x,b.y+b.height)]),[point(z.x+z.width,z.y),point(z.x+z.width,z.y+z.height)],
 [point(a.x,a.y),point(z.x+z.width,z.y)],[point(a.x,a.y+a.height),point(z.x+z.width,z.y+z.height)]];
 const fit=([p,q],lineIndex)=>{
  if(![...p,...q].every(Number.isFinite))return null;
  const dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);if(length<12)return null;
  const nx=-dy/length,ny=dx/length,limit=edgeAware?Math.min(1.5,pitch*.06):Math.min(6,Math.max(2,pitch*.16)),step=.5,at=(t,o)=>sample(p[0]+t*dx+o*nx,p[1]+t*dy+o*ny);
  const trials=[];
  for(let o=-limit;o<=limit+.01;o+=step){
   const train=[],held=[],segments=[[],[],[],[]];
   for(let k=1;k<=32;k++){const t=.05+.90*k/33,center=at(t,o),left=at(t,o-2.5),right=at(t,o+2.5);if(![center,left,right].every(Number.isFinite))return null;const value=(edgeAware?Math.max(left,right):Math.min(left,right))-center;(k%4===0?held:train).push(value);segments[Math.min(3,Math.floor((k-1)/8))].push(value);}
   const support=train.filter(x=>x>=.08).length/train.length,hold=held.filter(x=>x>=.08).length/held.length;
   const score=mean(train.map(x=>Math.max(0,Math.min(.8,x))));
   const segmentSupport=Math.min(...segments.map(a=>a.filter(x=>x>=.08).length/a.length));
   trials.push({o,support,hold,score,segmentSupport});
  }
  trials.sort((a,b)=>b.score-a.score);const best=trials[0];
  if(!best||best.support<.70||best.hold<.625||best.score<.085||lineIndex>=5&&best.segmentSupport<.625)return null;
  if(trials.some(t=>Math.abs(t.o-best.o)>=2&&t.support>=.70&&t.hold>=.625&&t.score>=best.score*.88))return null;
  // Measure physical line thickness using the median along-line profile.
  // Use the fitted line itself, not arbitrary interior ink, to set margins.
  const median=arr=>{const z=arr.slice().sort((a,b)=>a-b);return z[Math.floor(z.length/2)];};
  const profile=o=>median(Array.from({length:24},(_,k)=>at(.08+.84*(k+.5)/24,o)));
  const center=profile(best.o),paper=(edgeAware?Math.max:Math.min)(profile(best.o-3),profile(best.o+3));
  if(!Number.isFinite(center)||!Number.isFinite(paper)||paper-center<.08)return null;
  const threshold=center+.75*(paper-center);
  let lo=0,hi=0;while(lo<3&&profile(best.o-lo)<threshold)lo+=.25;while(hi<3&&profile(best.o+hi)<threshold)hi+=.25;
  if(lo>=3||hi>=3){if(!edgeAware)return null;lo=Math.min(lo,2);hi=Math.min(hi,2);}
  return {p:[p[0]+best.o*nx,p[1]+best.o*ny],q:[q[0]+best.o*nx,q[1]+best.o*ny],nx,ny,lo,hi,shift:best.o,support:Math.min(best.support,best.hold)};
 };
 const lines=boundaries.map(fit);if(lines.some(x=>!x))return fail('line-evidence');
 // Inset only past the measured print thickness + a half-pixel guard.
 const intersect=(a,b)=>{const u=[a.q[0]-a.p[0],a.q[1]-a.p[1]],v=[b.q[0]-b.p[0],b.q[1]-b.p[1]],det=u[0]*v[1]-u[1]*v[0];if(Math.abs(det)<.5*Math.hypot(...u)*Math.hypot(...v))return null;const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],t=(x*v[1]-y*v[0])/det;return [a.p[0]+t*u[0],a.p[1]+t*u[1]];};
 const shift=(a,sign)=>{const dist=sign*(sign>0?a.hi+.5:a.lo+.5);return {...a,p:[a.p[0]+dist*a.nx,a.p[1]+dist*a.ny],q:[a.q[0]+dist*a.nx,a.q[1]+dist*a.ny]};};
 const cells=[],fullCells=[];
 for(let j=0;j<4;j++){
  // Vertical normals point left; horizontal normals point down.
  const left=shift(lines[j],-1),right=shift(lines[j+1],1),top=shift(lines[5],1),bottom=shift(lines[6],-1);
  const corners=[intersect(left,top),intersect(right,top),intersect(right,bottom),intersect(left,bottom)];
  const full=[intersect(lines[j],lines[5]),intersect(lines[j+1],lines[5]),intersect(lines[j+1],lines[6]),intersect(lines[j],lines[6])];
  fullCells.push(full.every(p=>p&&p.every(Number.isFinite))?full:null);
  if(corners.some(p=>!p||!p.every(Number.isFinite)))return fail('intersection');
  const [tl,tr,br,bl]=corners,ww=(tr[0]-tl[0]+br[0]-bl[0])/2,hh=(bl[1]-tl[1]+br[1]-tr[1])/2;
  if(ww<.65*boxes[j].width*S||ww>1.15*boxes[j].width*S||hh<.65*boxes[j].height*S||hh>1.15*boxes[j].height*S)return fail('interior-size');
  cells.push(corners);
 }
 return {qualified:true,reason:'fit',cells,fullCells,maxShift:Math.max(...lines.map(l=>Math.abs(l.shift))),minSupport:Math.min(...lines.map(l=>l.support))};
}
export function sampleFittedCell(grid,j,sample,full=false){
 const cell=full?grid?.fullCells?.[j]:grid?.cells?.[j];
 if(!grid?.qualified||!cell)return null;
 const [a,b,c,d]=cell;
 const values=Float32Array.from({length:1444},(_,i)=>{const u=(i%38+.5)/38,v=(Math.floor(i/38)+.5)/38;return sample((1-v)*((1-u)*a[0]+u*b[0])+v*((1-u)*d[0]+u*c[0]),(1-v)*((1-u)*a[1]+u*b[1])+v*((1-u)*d[1]+u*c[1]));});
 return values.every(x=>Number.isFinite(x)&&x>=0&&x<=1)?values:null;
}

// v43: independent full fitted boundary view, not an enlarged inset crop.
// Subtract only position-matched, extended reference edge ink.
// Exact saturated overlap cannot be disambiguated; shadow only.
export function boundaryAwarePaper(student,reference){
 const valid=p=>p?.length===1444&&Array.from(p).every(v=>Number.isFinite(v)&&v>=0&&v<=1);
 if(!valid(student)||!valid(reference))return null;
 const bg=p=>Array.from(p).sort((a,b)=>a-b)[1299],a=bg(student),b=bg(reference);
 if(a<.72||b<.72||Math.abs(a-b)>.15)return null;
 const darkness=(p,g)=>Array.from(p,v=>Math.max(0,(g-v)/g)),s=darkness(student,a),r=darkness(reference,b);
 const idx=(edge,d,k)=>[d+38*k,37-d+38*k,k+38*d,k+38*(37-d)][edge];
 const profiles=Array.from({length:4},(_,e)=>Array.from({length:5},(_,d)=>{
  const vals=Array.from({length:28},(_,k)=>r[idx(e,d,k+5)]).sort((x,y)=>x-y);
  return vals.filter(v=>v>=.045).length>=21?vals[7]:0;
 }));
 if(profiles.some(p=>p[0]<.045&&p[1]<.045))return null;
 const edgePixel=i=>Math.min(i%38,37-i%38,Math.floor(i/38),37-Math.floor(i/38))<5;
 if(r.some((v,i)=>!edgePixel(i)&&v>=.12))return null;
 let removed=0,retained=0,saturated=0,peak=0,mass=0,compact=0;
 const paper=Float32Array.from(s,(v,i)=>{
  const x=i%38,y=Math.floor(i/38),ds=[x,37-x,y,37-y];
  const expected=Math.min(r[i],Math.max(...ds.map((d,k)=>profiles[k][d]??0)));
  const residual=Math.max(0,v-expected);
  removed+=Math.min(v,expected);retained+=residual;peak=Math.max(peak,residual);mass+=residual;
  if(residual>=.09)compact++;if(expected>=.85&&v>=.85)saturated++;
  return 1-residual;
 });
 return {paper:Uint8Array.from(paper,v=>Math.round(255*v)),evidence:{qualified:true,blank:peak<.085&&mass<=3.5&&compact===0,removed:removed/1444,retained:retained/1444,peak,mass,compact,saturated}};
}
export function acquireBoundaryCell(grid,reference,j,sample,refSample){
 const a=sampleFittedCell(grid,j,sample,true),b=sampleFittedCell(reference,j,refSample,true);
 return a&&b?boundaryAwarePaper(a,b):null;
}

export function fittedRectangleEvidence(grid,reference,j,sample,refSample){
 if(!grid?.qualified||!reference?.qualified)return {qualified:false,reason:!grid?.qualified?'student-'+(grid?.reason??'missing'):'reference-'+(reference?.reason??'missing')};
 const a=sampleFittedCell(grid,j,sample),b=sampleFittedCell(reference,j,refSample);
 if(!a||!b)return {qualified:false,reason:'sample'};
 const ink=rectangleResidualBlank(a,b);
 return {qualified:true,reason:'fit',maxShift:grid.maxShift,referenceShift:reference.maxShift,minSupport:Math.min(grid.minSupport,reference.minSupport),ink};
}


// v39: measure the residual photometric falloff from independently fitted
// physical boundaries, using a low quantile of long edge-parallel traces.
// Never discard the peripheral band: analyze residual ink on the entire crop.
export function measureRectHalo(sample){
 if(sample?.length!==1444||!Array.from(sample).every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const q=(a,p)=>{const z=Array.from(a).sort((x,y)=>x-y);return z[Math.floor(p*(z.length-1))];};
 const bg=q(sample,.9),dark=Array.from(sample,v=>Math.max(0,bg-v));
 const idx=(edge,d,k)=>[d+38*k,37-d+38*k,k+38*d,k+38*(37-d)][edge];
 const profiles=[];
 for(let edge=0;edge<4;edge++){
  const p=Array.from({length:8},(_,d)=>{
   const row=Array.from({length:26},(_,k)=>dark[idx(edge,d,k+6)]);
   return {floor:q(row,.25),median:q(row,.5),support:row.filter(x=>x>=.035).length/row.length};
  });
  // A halo must originate at the edge, be extended along the edge,
  // and decay toward the interior. A localized dot cannot fit it.
  let previous=.28;const levels=[];
  for(let j=0;j<8;j++){
   const t=p[j],usable=j<6&&t.support>=.75&&t.floor>=.025&&t.median<=previous+.06;
   if(!usable||j>0&&levels[j-1]===0){levels.push(0);continue;}
   const level=Math.min(.28,previous,t.floor);levels.push(level);previous=level;
  }
  // An extended ink feature that does not decay before the inner band
  // is not qualified print; retain the original image.
  if(p[6].support>=.50&&p[6].median>=.035||p[7].support>=.50&&p[7].median>=.035)levels.fill(0);
  profiles.push({levels,support:p[0].support});
 }
 const corrected=Float32Array.from(sample,(v,i)=>{
  const x=i%38,y=Math.floor(i/38),ds=[x,37-x,y,37-y];
  const expected=Math.max(...ds.map((j,k)=>profiles[k].levels[j]??0));
  // Keep all above-profile ink (including a dot or stroke on the halo).
  return Math.min(bg,v+Math.min(expected,dark[i]));
 });
 const apertures=[0,2,4,6].map(inset=>{
  const values=dark.filter((_,i)=>i%38>=inset&&i%38<38-inset&&Math.floor(i/38)>=inset&&Math.floor(i/38)<38-inset);
  return {inset,mean:mean(values),peak:Math.max(...values),mass:values.reduce((a,b)=>a+b,0)};
 });
 return {corrected,profiles,apertures,removed:Math.max(0,mean(dark)-mean(Array.from(corrected,v=>Math.max(0,bg-v))))};
}
export function haloRectangleEvidence(grid,reference,j,sample,refSample){
 if(!grid?.qualified||!reference?.qualified)return null;
 const a=sampleFittedCell(grid,j,sample),b=sampleFittedCell(reference,j,refSample);
 const h=measureRectHalo(a),r=measureRectHalo(b);if(!h||!r)return null;
 const ink=rectangleResidualBlank(h.corrected,r.corrected);
 return {paper:h.corrected,reference:r.corrected,evidence:{ink,apertures:h.apertures,profiles:h.profiles,removed:h.removed}};
}
