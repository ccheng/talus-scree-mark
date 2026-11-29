export function downloadProfileDiagnostics(data) {
  const body = { format: 'talus-template-diagnostics', version: 1, ...data };
  const blob = new Blob([JSON.stringify(body, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'scree-template-diagnostics.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function enrollmentDetails(check,components){
 return (check?.blocks??[]).filter(b=>!b.verified||b.inFrame===false).map(b=>{
  const label=components.find(c=>c.id===b.id)?.items.map(i=>i.id).join(', ')??b.id;
  const reasons=[b.inFrame===false?'response area clipped':null,b.missingRows?b.missingRows+' unsupported row(s)':null,b.missingSlots?b.missingSlots+' unsupported NR column(s)':null,b.missingColumns?b.missingColumns+' unsupported MC choice column(s)':null,b.extraRows?b.extraRows+' unexpected row(s)':null,b.spacingMismatch?'inconsistent spacing':null,b.relocatedChoices?b.relocatedChoices+' displaced centre(s)':null].filter(Boolean);
  const weak=(b.sites??[]).filter(s=>s.weak).map(s=>s.item+' '+(label.startsWith('NR')?'column '+s.column+', ':'')+(s.symbol==='.'?'decimal':s.symbol));
  const spacing=(b.sites??[]).filter(s=>s.spacingSuspect).map(s=>s.item+' '+(label.startsWith('NR')?'column '+s.column+', ':'')+(s.symbol==='.'?'decimal':s.symbol));
  return {id:b.id,label,spacing,summary:label+': '+b.supported+'/'+b.checked+' printed outlines supported'+(reasons.length?' — '+reasons.join('; '):'')+'.',weak};
 });
}
