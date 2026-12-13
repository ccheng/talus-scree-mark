// Local response audit. Explicitly whitelist numerical measurements, never pixels,
// coordinates, names, key answers, or arbitrary recognition-engine objects.
const finite=v=>Number.isFinite(v)?v:null;
const markStates=new Set(['filled','unfilled','uncertain','unknown']);
const statusNames=new Set(['single','blank','multiple','ambiguous','unreadable']);
const optionSymbol=s=>typeof s==='string'&&/^[A-Z0-9.]$/.test(s)?s:'';
export function captureReading(engine,reading,groups,selected=false){
 const rs=reading?.slots??(reading?.choices?[reading]:[]);
 return {engine,selected,status:statusNames.has(reading?.status)?reading.status:'unavailable',
  response:typeof reading?.rawText==='string'&&/^[A-Z0-9. ]{1,4}$/.test(reading.rawText)?reading.rawText:null,
  groups:groups.map((g,j)=>{
   const r=rs[j],bySymbol=new Map((r?.choices??[]).map(c=>[c.symbol,c]));
   const choices=g.choices.map(c=>{const symbol=optionSymbol(c.symbol),v=bySymbol.get(symbol);return {symbol,score:finite(v?.score),signal:finite(v?.signal),probability:finite(v?.probability),state:markStates.has(v?.state)?v.state:'',usable:typeof v?.quality?.usable==='boolean'?v.quality.usable:null,...Object.fromEntries(['weightMass','effectiveSamples','weightedCapacity','weightedPrint','weightedUncertainty','weightedBias','weightedWitnesses'].map(k=>[k,finite(v?.[k])]))};});
   const ranking=choices.map(c=>c.signal??c.score).filter(Number.isFinite).sort((a,b)=>b-a);
   return {slot:groups.length===1?null:j+1,status:statusNames.has(r?.status)?r.status:'unavailable',margin:ranking.length>=2?ranking[0]-ranking[1]:null,choices};
  })};
}
export function captureMcEvidence(primary,reading){return [captureReading('scanner-independent-mc',reading,[primary],!!reading)];}
export function captureNrEvidence(primary,combined,one,margin,cross,mask,tolerant=null,recovered=false,shadow=null){
 const readings=[['nr-one-pass',one],['nr-residual',margin],['nr-cross-page',cross],['nr-glyph-mask',mask]];
 const selected=combined?.slots;
 if(tolerant)readings.push(['nr-glyph-mask-tolerant',tolerant]);
 const operational=readings.map(([engine,r])=>captureReading(engine,r,primary.slots??[],recovered?engine==='nr-glyph-mask-tolerant':!!selected&&r?.slots===selected));
 if(shadow){if(!tolerant)operational.push({...captureReading('nr-glyph-mask-tolerant',shadow.tolerant,primary.slots??[],false),shadow:true});for(const name of ['feathered','empirical'])operational.push({...captureReading('nr-glyph-mask-'+name,shadow[name],primary.slots??[],false),shadow:true});}
 return operational;
}
const fmt=n=>Number.isFinite(n)?n.toFixed(3):'NA';
export function reviewEvidenceReason(reason,raw){
 const evidence=raw?.bubbleAudit??[];
 if(!evidence.length)return reason+(reason?' ':'')+'[bubble measurements unavailable]';
 if(raw.kind==='mc'){
  const g=evidence[0]?.groups[0];
  if(!g)return reason+' [bubble measurements unavailable]';
  const r=raw.mcRecovery,op=raw.mcOperationalRecovery;const shadow=op?.accepted?'; accepted '+r.candidate+' via '+op.method+'; dominance='+fmt(r.dominance):r?.candidate?'; experimental recovery candidate '+r.candidate+' ('+r.status+', dominance='+fmt(r.dominance)+'); still requires review':'';
  return reason+' [ink-fill: '+g.choices.map(c=>c.symbol+'='+fmt(c.score)).join(', ')+'; separation='+fmt(g.margin)+shadow+']';
 }
 // Show the strongest two candidates of each unresolved slot per reader.
 // Include all slots when a reader abstains or conflicts at response level.
 const relevant=evidence.filter(e=>e.status!=='unavailable'&&!e.shadow);
 const summaries=relevant.map(e=>{
  const groups=e.groups.filter(g=>g.status!=='single'&&g.status!=='blank');
  const chosen=groups.length?groups:e.groups;
  return e.engine+' ('+chosen.map(g=>{
   const ranked=g.choices.filter(c=>Number.isFinite(c.signal??c.score)).sort((a,b)=>(b.signal??b.score)-(a.signal??a.score)).slice(0,2);
   return 'slot '+g.slot+': '+(ranked.length?ranked.map(c=>c.symbol+'='+fmt(c.signal??c.score)).join(', '):'unavailable');
  }).join('; ')+')';
 });
 return reason+' [NR ink/signal; '+(summaries.join('; ')||'measurements unavailable')+']';
}
export function attachBatchEvidence(grade,observations){
 const byId=new Map(observations.map(o=>[o.id,o]));
 return {...grade,items:grade.items.map(item=>{
  const raw=byId.get(item.id);
  const nrRecovered=raw?.nrMaskRecovery?.accepted===true;
  const integration=raw?.v49Integration??raw?.v40Integration??raw?.v27Integration??raw?.v26Integration,integrated=integration?.enabled===true;
  const recovered=raw?.mcOperationalRecovery?.accepted===true||(integrated?integration.recovered===true:nrRecovered);
  return {...item,...(integrated&&(item.pending||recovered)?{reason:integration.reason}:item.pending||recovered?{reason:reviewEvidenceReason(nrRecovered?'glyph-mask-tolerance-recovery':recovered?'dominant-mark-recovery ('+raw.mcOperationalRecovery.method+')':item.reason,raw)}:{}),recovered,mcOperationalRecovery:raw?.mcOperationalRecovery??null,nrMaskRecovery:raw?.nrMaskRecovery??null,
   bubbleAudit:raw?.bubbleAudit??[],v26Integration:raw?.v26Integration??null,v27Integration:raw?.v27Integration??null,v49Integration:raw?.v49Integration??null,v40Integration:raw?.v40Integration??null,recognitionKind:raw?.kind??null,recognitionStatus:raw?.status??'unavailable',mcRecovery:raw?.mcRecovery??null};
 })};
}
export function csvCell(value){
 const text=String(value??'');
 return '"'+(/^\s*[=+\-@]|^[\t\r\n]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
}
export function recognitionAuditCsv({results}){
 const fields=['Page','Question','Kind','Slot','Option','Reader','Decision evidence source','Reader response','Reader status','Slot status','Ink-fill score','Glyph-adjusted signal','Model probability (uncalibrated)','Bubble state','Usable','Separation','Recognized response','Operational status','Review','Points','MC recovery shadow status','MC recovery candidate','MC absolute rule','MC relative rule','MC capped rule','MC spatial rule','MC dominance','Spatial mean','Spatial spread','Spatial coverage 20','Spatial coverage 50','Spatial coverage 75','MC operational recovery','MC recovery method','MC recovery disposition','NR tolerant mask recovery','NR recovery disposition','Experimental shadow reader','Weighted mass','Effective samples','Weighted paper capacity','Weighted printed ink','Weighted glyph uncertainty','Weighted residual bias','Weighted witness slots','OCR circle result','OCR circle glyph','OCR circle score (uncalibrated)','OCR interior result','OCR interior glyph','OCR interior score (uncalibrated)','OCR raw ink','OCR witness baseline','OCR witness slots','Aperture requested radius factor','Aperture actual radius factor','Aperture effective area (nominal areas)','Integrated student darkness','Integrated blank darkness','Signed added darkness','Aperture witness spread','Aperture witness pages','Aperture OCR witness pages','Aperture baseline source','Aperture local paper level','Aperture witness positions','Aperture witness observations','Python sampling mode','Python baseline source','Python disk mean','Python disk median','Python disk coverage','Python disk SD','Python minimum quadrant','Python largest component','Python D1','Python D2','Python D3','Python page noise','Python shading S','Python threshold T','NR integration mode','NR integration disposition','Legacy NR response','Legacy NR status','Legacy NR review','Legacy decision evidence source','NR integration version','v26 control disposition','Handwriting shadow response','Handwriting shadow relation','Handwriting slot symbol','Handwriting slot confidence (uncalibrated)'];
 const rows=[];
 for(const {page,grade} of results){
  if(!grade)continue;
  for(const i of grade.items){
   for(const e of i.bubbleAudit??[])for(const g of e.groups)for(const c of g.choices){const integration=i.v49Integration??i.v40Integration??i.v27Integration??i.v26Integration,activeReader=i.v49Integration?'v49-integrated':i.v40Integration?'v40-integrated':i.v27Integration?'v27-integrated':'v26-integrated',r=i.mcRecovery,f=r?.spatialFeatures?.find(v=>v.symbol===c.symbol)?.features;const number=v=>Number.isFinite(v)?fmt(v):'',yn=v=>typeof v==='boolean'?(v?'yes':'no'):'';rows.push([page,i.id,g.slot===null?'MC':'NR',g.slot,c.symbol,e.engine,(integration?.enabled&&e.engine!==activeReader?false:e.selected)?'yes':'no',e.response??'',e.status,g.status,Number.isFinite(c.score)?fmt(c.score):'',Number.isFinite(c.signal)?fmt(c.signal):'',Number.isFinite(c.probability)?fmt(c.probability):'',c.state,c.usable===null?'':c.usable?'yes':'no',Number.isFinite(g.margin)?fmt(g.margin):'',i.raw??'',i.recognitionStatus,i.pending?'yes':'no',i.points,r?.status??'',r?.candidate??'',yn(r?.absolute),yn(r?.relative),yn(r?.capped),yn(r?.spatial),number(r?.dominance),number(f?.mean),number(f?.spread),number(f?.coverage20),number(f?.coverage50),number(f?.coverage75),yn(i.mcOperationalRecovery?.accepted),i.mcOperationalRecovery?.method??'',i.mcOperationalRecovery?.reason??'',yn(i.nrMaskRecovery?.accepted),i.nrMaskRecovery?.reason??'',yn(e.shadow===true),number(c.weightMass),number(c.effectiveSamples),number(c.weightedCapacity),number(c.weightedPrint),number(c.weightedUncertainty),number(c.weightedBias),number(c.weightedWitnesses),c.glyphOcr?.circle?.status??'',c.glyphOcr?.circle?.glyph??'',number(c.glyphOcr?.circle?.score),c.glyphOcr?.interior?.status??'',c.glyphOcr?.interior?.glyph??'',number(c.glyphOcr?.interior?.score),number(c.glyphRawInk),number(c.glyphWitnessBaseline),number(c.glyphWitnessCount),Number.isFinite(c.aperture?.requested)?c.aperture.requested:/^(aperture|hierarchical)-/.test(e.engine)?e.engine.split('-')[1]:'',number(c.aperture?.factor),number(c.aperture?.area),number(c.aperture?.raw),number(c.aperture?.baseline),number(c.aperture?.signal),number(c.aperture?.spread),number(c.aperture?.witnesses),number(c.aperture?.ocrWitnesses),['same-position','same-symbol','verified-blank','uncalibrated'].includes(c.aperture?.source)?c.aperture.source:'',number(c.aperture?.paper),number(c.aperture?.positions),number(c.aperture?.observations),['fixed','local'].includes(c.pythonDisk?.mode)?c.pythonDisk.mode:'',['key','peer'].includes(c.pythonDisk?.baseline)?c.pythonDisk.baseline:'',...['mean','median','coverage','sd','quadrant','connected','d1','d2','d3','noise','S','T'].map(n=>number(c.pythonDisk?.[n])),integration?integration.enabled?'adaptive-preview':'legacy':'',integration?.reason??'',integration?.legacy?.rawText??'',integration?.legacy?.status??'',yn(integration?.legacy?.review),integration&&e.engine!==activeReader&&e.engine!=='v26-integrated'?yn(e.selected===true):'',i.v49Integration?'v49':i.v40Integration?'v40':i.v27Integration?'v27':i.v26Integration?'v26':'',i.v27Integration?i.v26Integration?.reason??'':'',i.handwritingShadow?.rawText??'',i.handwritingShadow?.relation??'',i.handwritingShadow?.slots?.[g.slot-1]?.symbol??'',number(i.handwritingShadow?.slots?.[g.slot-1]?.confidence)]);}
  }
 }
 return [fields,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}


// Default audit: one row per question, with compact, whitelisted reader
// decisions; the original per-bubble export remains a separate forensic tool.
export function compactRecognitionAuditCsv({results}){
 const fields=['Page','Question','Kind','Recognized response','Effective response','Operational status','Review','Points','Reason','Bubble readers (JSON)','NR readers (JSON)','Handwriting response','Handwriting relation','Handwriting slots (JSON)','Handwriting pose evidence (JSON)','Handwriting variants (JSON)'];
 const raw=s=>typeof s==='string'&&/^[A-Z0-9. ]{1,4}$/.test(s)?s:null;
 const status=s=>statusNames.has(s)?s:'unavailable';
 const reading=r=>({response:raw(r?.rawText),status:status(r?.status),review:r?.review===true});
 const readers=o=>Object.fromEntries(Object.entries(o??{}).filter(([n,r])=>/^[a-zA-Z0-9-]{1,80}$/.test(n)&&r&&typeof r==='object').map(([n,r])=>[n,reading(r)]));
 const encode=v=>v==null?'':JSON.stringify(v);
 const rows=[];
 for(const {page,grade,error} of results){
  if(!grade){rows.push([page,'','','','','unreadable','','','Page unreadable',...Array(7).fill('')]);continue;}
  for(const i of grade.items){
   const integration=i.v49Integration??i.v40Integration??i.v27Integration??i.v26Integration,active=i.v49Integration?'v49-integrated':i.v40Integration?'v40-integrated':i.v27Integration?'v27-integrated':'v26-integrated';
   const bubbles=(i.bubbleAudit??[]).map(e=>({reader:e.engine,response:raw(e.response),status:status(e.status),selected:integration?.enabled&&e.engine!==active?false:e.selected===true,shadow:e.shadow===true}));
   const h=i.handwritingShadow;
   rows.push([page,i.id,i.recognitionKind??(h?'nr':i.id?.startsWith('NR')?'nr':'mc'),raw(i.raw),raw(i.effective),i.recognitionStatus,i.pending?'yes':'no',i.points,i.pending||i.recovered?i.reason??'':'',encode(bubbles),encode(readers(i.nrReaderSummary)),raw(h?.rawText),h?.relation??'',encode(h?.slots),encode(h?.poseSlots),encode(h?.variants?readers(h.variants):null)]);
  }
 }
 return [fields,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
