// RRE-23b research-only source adapter. This file must never be imported by the product.
function instrumentMarks(src){
 const change=(a,b)=>{if(src.split(a).length!==2)throw Error("Unexpected SRE source shape: "+a);src=src.replace(a,b)};
 change("function observeBubble(image, matrix, option) {","export function observeBubble(image, matrix, option) {");
 change("if (!usable) return { symbol, score: null, quality, evidence };","// Research shadow: compute the evidence despite statistical quality gate.\n  const continuous = { backgroundSamples, outlineSamples, coreSamples, contrast, support, rawMeanCore: coreSamples.reduce((a,b)=>a+b,0)/coreSamples.length };");
 change("const rawScore = darkness / coreSamples.length;","const rawScore = darkness / coreSamples.length;\n  const signed = (rawScore - (option.blankInk ?? 0)) / (1 - (option.blankInk ?? 0));\n  const research = { ...continuous, rawScore, signed, observed: Number.isFinite(signed) };\n  if (!usable) return { symbol, score: null, quality, evidence, research };");
 change("return { symbol, score: rawScore, quality, evidence };","return { symbol, score: rawScore, quality, evidence, research };");
 change("return { symbol, score, quality, evidence, rawScore, blankInk: option.blankInk };","return { symbol, score, quality, evidence, rawScore, blankInk: option.blankInk, research };");
 return src;
}
function fixture(seed,n,kind,{contrast=1,noise=.015,dx=0,dy=0,glyph=false,blur=.2}={}){
 let s=seed>>>0;const u=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return(s+.5)/4294967296},g=()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()),clamp=x=>Math.max(0,Math.min(255,x));
 const width=n*26+28,height=56,r=8,choices=Array.from({length:n},(_,i)=>({x:20+i*26,y:28,radius:r,symbol:String(i)})),selected=kind==="blank"||kind==="ghost"?[]:kind==="multiple"?[1,3]:[Math.floor(u()*n)],ghost=kind==="ghost"?Math.floor(u()*n):-1;
 const background=175+70*u(),amp=kind==="weak"?.10+.10*u():kind==="ghost"?.07+.09*u():.35+.48*u();
 function raster(blank){const values=new Uint8Array(width*height);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=Math.max(0,Math.min(n-1,Math.round((x-20-(blank?0:dx))/26))),b=choices[k],xx=x-b.x-(blank?0:dx),yy=y-b.y-(blank?0:dy),d=Math.hypot(xx,yy);
 const ring=(blank?1:contrast)*.73*Math.exp(-((d-r)*(d-r))/(2*(.85+blur)**2)),print=glyph?.34*Math.exp(-((xx+(k%3-1)*.8)**2)/1.2)*Number(Math.abs(yy)<r*.43):0;
 const ink=blank?0:(selected.includes(k)||k===ghost)?amp*Math.exp(-((d/(r*.8))**6))*(kind==="ghost"?.40+.60*u():.86+.14*u()):0;
 values[y*width+x]=Math.round(clamp((blank?245:background)*(1-ring-print-ink)+(blank?0:(x/width-.5)*12+255*noise*g())));
 }return{width,height,values}}
 return {blank:raster(true),photo:raster(false),choices,selected,kind};
}
function extract(f,base,soft){
 const eye=[1,0,0,0,1,0,0,0,1],choices=f.choices.map(b=>{const q=base.observeBubble(f.blank,eye,b);return {...b,...(f.choices.length===10&&Number.isFinite(q.score)?{blankInk:Math.min(.72,q.score)}:{})}});
 const hard=choices.map(b=>base.observeBubble(f.photo,eye,b)),shadow=choices.map(b=>soft.observeBubble(f.photo,eye,b));
 const canonical=r=>{const {research,...rest}=r;return JSON.stringify(rest)};
 if(hard.some((r,i)=>canonical(r)!==canonical(shadow[i])))throw Error("SRE parity failure");
 const values=shadow.map((q,i)=>{const p=base.observeBubble(f.blank,eye,f.choices[i]);const a=q.research;return {symbol:q.symbol,legacy:q.score,available:!!a&&a.observed,raw:a?.rawScore??null,signed:a?.signed??null,reference:p.score??null,contrast:q.quality.contrast??null,support:q.quality.outlineSupport??null,radius:q.evidence.sourceRadius,background:q.quality.background??null,deltaMean:a?(p.quality.background??245)-a.rawMeanCore:null}});
 const original=base.readBubbleRegions(f.photo,eye,[{id:"R",kind:"mc",choices}])[0];
 return {values,original,selected:f.selected,kind:f.kind};
}
function run(base,soft){
 const out={};for(const [condition,opts] of Object.entries({ideal:{noise:.008},lowContrast:{contrast:.17},offset:{dx:1.5,dy:-1.2},printed:{glyph:true},blur:{blur:1.2},combined:{contrast:.35,dx:1.4,dy:1.2,glyph:true,noise:.028,blur:.8}})){
 const m={groups:0,positions:0,legacyUnavailable:0,continuousRecovered:0,parityFailures:0,originalCorrect:0,originalWrong:0,originalReview:0};
 for(let i=0;i<60;i++){const n=opts.glyph?10:i%2?4:5,kind=["normal","normal","blank","weak","ghost","multiple"][i%6],q=extract(fixture(9147+i*379,n,kind,opts),base,soft);m.groups++;m.positions+=n;for(const v of q.values){if(v.legacy===null){m.legacyUnavailable++;if(v.available)m.continuousRecovered++;}}
 if(q.original.review){m.originalReview++;continue}const pred=q.original.status==="blank"?[]:[Number(q.original.symbol)];if(pred.join()===q.selected.join())m.originalCorrect++;else m.originalWrong++;
 }out[condition]=m}return out;
}
export {instrumentMarks,fixture,extract,run};
