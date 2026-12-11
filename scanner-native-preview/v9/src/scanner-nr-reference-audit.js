import { normalizeAnswer } from './grading.js';

// Local-only optional reference import. A Python audit is a comparator,
// not ground truth. The teacher must confirm page identity/order.
export const studentAuditEngines=['primary','onePass','joint','cross','ensemble','mask','maskEnsemble'];
export const studentAuditFields=['compared','exact','incorrect','review','gradeAgree','falseCredit','falseDenial'];
function csvRows(text){
 if(typeof text!=='string'||text.length>12000000)throw Error('Invalid or oversized NR comparison CSV.');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c==='"'&&!cell&&!closed){quoted=true;continue;}
  if(c===','||c==='\n'||c==='\r'){
   row.push(cell);cell='';closed=false;
   if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(v=>v!==''))rows.push(row);row=[];}
   continue;
  }
  if(closed||c==='"')throw Error('Malformed NR comparison CSV.');
  cell+=c;
 }
 if(quoted)throw Error('Malformed NR comparison CSV.');
 row.push(cell);if(row.some(v=>v!==''))rows.push(row);
 return rows;
}
function refResponse(raw){
 const v=String(raw??'').trim().replace(/-+$/g,m=>' '.repeat(m.length));
 if(v===''||v==='    ')return '    ';
 if(v.length>4||!/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/.test(v))return null;
 return v.padEnd(4,' ');
}
export function parseStudentNrReference(text){
 const rows=csvRows(text);const header=rows.shift()?.map(s=>s.trim().toLowerCase())??[];
 if(new Set(header).size!==header.length)throw Error('Duplicate comparison CSV headers.');
 const index=name=>header.indexOf(name);
 const python=['page','type','question','detected','review'].every(k=>index(k)>=0);
 const manual=['page','question','response'].every(k=>index(k)>=0)&&!python;
 if(!python&&!manual)throw Error('Use Page,Question,Response or the Python bubble audit CSV (Page,Type,Question,Detected,Review).');
 const records=new Map();let skipped=0;
 for(const row of rows){
  if(row.length!==header.length)throw Error('Inconsistent comparison CSV columns.');
  if(python&&row[index('type')].trim().toUpperCase()!=='NR')continue;
  const pageText=row[index('page')].trim(),q=row[index('question')].trim().toUpperCase();
  if(!/^\d+$/.test(pageText)||! /^(?:NR)?[1-9]\d*$/.test(q))throw Error('Invalid comparison CSV page or question identifier.');
  const page=Number(pageText)+(python?1:0),id=q.startsWith('NR')?q:'NR'+q;
  if(!Number.isSafeInteger(page)||page<1)throw Error('Invalid comparison CSV page.');
  const k=page+':'+id;if(records.has(k))throw Error('Duplicate NR comparison row.');
  let response=refResponse(row[index(python?'detected':'response')]);
  if(python){
   const review=row[index('review')].trim().toLowerCase();
   if(!['0','false','no',''].includes(review))response=null;
  }
  if(response===null)skipped++;
  records.set(k,{page,id,response});
 }
 if(!records.size)throw Error('No NR rows found in comparison CSV.');
 return {kind:python?'python-comparator':'teacher-reference',records,skipped};
}
export function validateStudentNrReference(reference,template,pageCount){
 if(!reference)return null;
 const nr=new Map(template.items.filter(i=>i.kind==='nr').map(i=>[i.id,i]));
 for(const r of reference.records.values()){
  if(!nr.has(r.id)||r.page>pageCount)throw Error('Comparison CSV does not match the student stack or NR question identities.');
  if(r.response!==null&&normalizeAnswer(nr.get(r.id),r.response).status==='invalid')throw Error('Comparison CSV contains a response outside the discovered NR layout.');
 }
 return {kind:reference.kind,rows:reference.records.size,skipped:reference.skipped,expected:pageCount*nr.size};
}
export function auditStudentNrPage(reference,page,template,observations,key){
 const fields=()=>Object.fromEntries(studentAuditFields.map(k=>[k,0]));
 const out={matched:0,missing:0,referenceReview:0,engines:Object.fromEntries(studentAuditEngines.map(k=>[k,fields()]))};
 const byId=new Map((observations??[]).map(i=>[i.id,i]));
 for(const item of template.items.filter(i=>i.kind==='nr')){
  const row=reference.records.get(page+':'+item.id);
  if(!row){out.missing++;continue;}
  if(row.response===null){out.referenceReview++;continue;}
  out.matched++;
  const truth=row.response,expected=normalizeAnswer(item,key[item.id]),truthValue=normalizeAnswer(item,truth);
  const truthCredit=expected.status==='valid'&&truthValue.status==='valid'&&truthValue.value===expected.value;
  for(const name of studentAuditEngines){
   const a=out.engines[name],r=byId.get(item.id)?.nrStudentAudit?.[name];a.compared++;
   if(!r||r.review||!['single','blank'].includes(r.status)){a.review++;continue;}
   const raw=r.status==='blank'?'    ':typeof r.rawText==='string'&&r.rawText.trim()?refResponse(r.rawText):null;
   if(raw===null){a.review++;continue;}
   if(raw===truth)a.exact++;else a.incorrect++;
   const parsed=normalizeAnswer(item,raw);
   if(parsed.status==='invalid'){a.review++;if(raw===truth)a.exact--;else a.incorrect--;continue;}
   const credit=expected.status==='valid'&&parsed.status==='valid'&&parsed.value===expected.value;
   if(credit===truthCredit)a.gradeAgree++;else if(credit)a.falseCredit++;else a.falseDenial++;
  }
 }
 return out;
}

// A finite batch qualification result is descriptive, never an automatic
// release gate. A Python comparator alone cannot establish visual truth.
export function summarizeStudentQualification(report){
 if(!report||!Number.isSafeInteger(report.expected)||report.expected<=0)return null;
 const a=report.engines?.maskEnsemble;
 if(!a)return null;
 const consistent=report.matched+report.missing+report.referenceReview===report.expected&&a.compared===report.matched&&a.exact+a.incorrect+a.review===a.compared&&a.gradeAgree+a.falseCredit+a.falseDenial===a.exact+a.incorrect;
 const complete=consistent&&report.matched===report.expected;
 const exact=complete&&a.exact===report.expected&&a.incorrect===0&&a.review===0&&a.falseCredit===0&&a.falseDenial===0;
 return {referenceKind:report.kind,complete,consistent,exact,expected:report.expected,matched:report.matched,resolved:a.exact+a.incorrect,exactResponses:a.exact,incorrect:a.incorrect,review:a.review,falseCredit:a.falseCredit,falseDenial:a.falseDenial};
}
