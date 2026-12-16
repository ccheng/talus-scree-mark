// One locally adjudicated sheet per record. Binary item points, null means unresolved.
// No names, scans, answers or identifiers are needed in the aggregate output.
export function paired(sheets){
 if(!Array.isArray(sheets)||!sheets.length)throw Error('No paired sheets');
 const stats=()=>({awards:0,denials:0,unresolved:0,wrongTotals:0,affectedSheets:0,pendingSheets:0,seconds:0});
 const out={sheets:sheets.length,items:0,reviewed:0,human:stats(),assisted:stats(),humanOnlyErrors:0,assistedOnlyErrors:0,bothWrong:0,pairedItems:0};
 for(const s of sheets){
  const n=s.truth?.length;
  if(!Array.isArray(s.truth)||!n||s.truth.some(x=>x!==0&&x!==1)||!Array.isArray(s.review)||s.review.length!==n||s.review.some(x=>typeof x!=='boolean'))throw Error('Invalid reference or review flags');
  out.items+=n;out.reviewed+=s.review.filter(Boolean).length;
  for(const method of ['human','assisted']){
   const a=s[method],time=s[method+'Seconds'],r=out[method];
   if(!Array.isArray(a)||a.length!==n||!Number.isFinite(time)||time<0)throw Error('Incomplete pair');
   r.seconds+=time;
   let delta=0,errors=0,pending=false;
   for(let i=0;i<n;i++){
    if(a[i]===null){pending=true;r.unresolved++;continue;}
    if(a[i]!==1&&a[i]!==0)throw Error('Invalid item points');
    const d=a[i]-s.truth[i];
    if(d){errors++;delta+=d;r[d>0?'awards':'denials']++;}
   }
   if(errors)r.affectedSheets++;
   if(pending)r.pendingSheets++;
   else if(delta)r.wrongTotals++;
  }
  for(let i=0;i<n;i++){
   if(s.human[i]===null||s.assisted[i]===null)continue;
   out.pairedItems++;
   const h=s.human[i]!==s.truth[i],a=s.assisted[i]!==s.truth[i];
   if(h||a)out[h&&a?'bothWrong':h?'humanOnlyErrors':'assistedOnlyErrors']++;
  }
 }
 return out;
}
