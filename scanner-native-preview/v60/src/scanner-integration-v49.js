// Only a reader result and its physical evidence enter this decision.
// The grading key and comparison CSV are downstream consumers.
import {normalizeAnswer} from './grading.js';

function gate(i,t,proof,page){
  const a=i.nrStudentAudit,r=a?.v48Projected,legacy=i.v27Integration?.legacy;
  if(t?.kind!=='nr'||i.review!==true||i.status!=='unreadable'||
     i.v27Integration?.enabled!==true||i.v27Integration.reason!=='unsupported-geometry'||
     i.recognitionTrace?.unobservable!==true||a?.v40Integrated?.review!==true)return 'ineligible';
  if(!proof||proof.page!==page||!Number.isSafeInteger(page)||page<1||proof.count!==25)return 'evidenceMissing';
  if(!r||r.review!==false||r.status!=='single'||typeof r.rawText!=='string'||r.rawText.length!==4||
      normalizeAnswer(t,r.rawText).status!=='valid')return 'invalid';
  const groups=proof.audit?.groups;
  if(i.slots?.length!==4||t.slots.length!==4||groups?.length!==4||
    proof.audit.status!=='single'||proof.audit.response!==r.rawText)return 'invalid';
  const missing=[];
  for(const [j,g] of i.slots.entries()){
    const symbols=t.slots[j],choices=groups[j].choices;
    if(g.status==='single'&&g.review===false&&g.symbol!=null&&g.symbol!==r.rawText[j])return 'bubbleConflict';
    if(g.status==='multiple'||groups[j].status==='multiple')return 'multiple';
    if(g.choices.length!==symbols.length||choices.length!==symbols.length||
      groups[j].status!==(r.rawText[j]===' '?'blank':'single'))return 'invalid';
    for(const symbol of symbols){
      const c=g.choices.find(x=>x.symbol===symbol),m=choices.find(x=>x.symbol===symbol);
      if(typeof c?.evidence?.choiceObservable!=='boolean'||!Number.isFinite(m?.signal))return 'invalid';
      if(!c.evidence.choiceObservable)missing.push({j,symbol});
    }
  }
  if(missing.length!==1||missing[0].j!==proof.slot||missing[0].symbol!==proof.symbol||
    proof.state!==(r.rawText[proof.slot]===proof.symbol?'filled':'unfilled'))return 'evidenceMissing';
  const readers=[legacy,a.primary,a.operational,a.v24Adaptive18,a.v25LocalCandidate,a.v25SpatialConsensus];
  if(i.recognitionTrace.multiple||readers.some(v=>v?.status==='multiple')||
    i.bubbleAudit?.some(e=>(!e.shadow||['v24-adaptive-.18','v25-local-candidate'].includes(e.engine))&&(e.status==='multiple'||e.groups?.some(g=>g.status==='multiple'))))return 'multiple';
  if(readers.some(v=>v?.review===false&&['single','blank'].includes(v.status)&&v.rawText!==r.rawText))return 'bubbleConflict';
  const h=i.handwritingShadow;
  if(!h)return 'evidenceMissing';
  if((h.status==='single'&&h.review===false&&h.rawText!==r.rawText)||
    h.slots?.some((s,j)=>s.symbol!=null&&s.symbol!==r.rawText[j]))return 'writingConflict';
  return 'qualified';
}

export function integrateV49(observation,template,proofs,page,enabled){
  const summary={items:0,applied:0,review:0,variantConflict:0};
  const templates=new Map(template.items.map(t=>[t.id,t]));
  const items=observation.items.map(i=>{
    if(i.kind!=='nr')return i;
    summary.items++;
    const proof=proofs?.get(i.id);
    const reason=enabled&&observation.status==='read'&&observation.registration?.status==='registered'?
      gate(i,templates.get(i.id),proof,page):'ineligible';
    summary[reason]=(summary[reason]??0)+1;
    const a=i.nrStudentAudit;
    const applied=reason==='qualified';
    const reading=applied?a.v48Projected:{status:i.status,review:i.review,rawText:i.rawText??null};
    const next={...i,nrStudentAudit:{...a,v49Integrated:reading}};
    summary.review+=Number(reading.review===true);
    if(!applied)return next;
    summary.applied++;
    const variantConflict=Object.values(i.handwritingShadow.variants??{}).some(v=>v?.status==='single'&&v.review===false&&v.rawText!==reading.rawText);
    summary.variantConflict+=Number(variantConflict);
    return {...next,...reading,confidence:null,reasons:[],
      v49Integration:{enabled:true,accepted:true,recovered:true,reason:'template-projected-geometry',variantConflict,
        legacy:{status:i.status,review:i.review,rawText:i.rawText}},
      slots:i.slots.map((g,j)=>({...g,symbol:reading.rawText[j]===' '?null:reading.rawText[j],
        status:reading.rawText[j]===' '?'blank':'single',review:false,reasons:[]})),
      bubbleAudit:[...(i.bubbleAudit??[]).map(e=>({...e,selected:false})),
        {...proof.audit,engine:'v49-integrated',selected:true,shadow:false}]};
  });
  return {observation:{...observation,items},summary};
}
