import {writingPage} from './scanner-writing-audit-v63.js';
import {auditView} from './scanner-context-v62.js';
import {toGrayImage} from './omr-image.js';
import {maskSites,auditPdf,jpegZip} from './scanner-pixel-export.js';
import {openPdf} from './pdf-input.js';
import {pageTransform} from './markerless-registration.js';
import {project} from './projective.js';
import {requestCandidate,serializeImage} from './cp29/local-d9jk2.js';
import {scannerPageRows} from './scanner-marked-consensus.js';
import {pageScale} from './psa-nr-discovery.js';

export function mapSites(image,points){
 const m=pageTransform(image.pdfPage,image.pdfCorners);
 return points.flatMap(p=>{
  const q=project(m,p.x,p.y),edge=project(m,p.x+p.radius,p.y);
  return q&&edge?[{...p,...q,radius:Math.hypot(edge.x-q.x,edge.y-q.y)}]:[];
 });
}
export function blockSites(image,blocks){
 return mapSites(image,blocks.flatMap(b=>b.items.flatMap(i=>(i.kind==='mc'?[i]:i.slots??[]).flatMap(g=>
  g.choices.map(c=>({...c,kind:i.kind,projected:['inferred','fitted'].includes(c.provenance)}))))));
}
export async function probeRows(image,signal){
 const result=await requestCandidate('probe-scanner-mc',{image:serializeImage(image),corners:image.pdfCorners,variant:'marked-native'},signal);
 return scannerPageRows(result);
}
export function rowSites(image,rows){
 return mapSites(image,rows.flatMap(r=>r.points.filter(p=>p.radius>0).map(p=>({...p,kind:'mc'}))));
}
async function detect(image,signal,existing){
 const page=image.pdfPage,sites=[...existing],errors=[];
 const needs=k=>!existing.some(p=>p.kind===k);
 if(needs('mc'))try{
  sites.push(...rowSites(image,await probeRows(image,signal)));
 }catch{signal.throwIfAborted();errors.push('MC');}
 if(needs('nr'))try{
  const native=await requestCandidate('discover',{image:serializeImage(image),corners:image.pdfCorners,page,nativePage:page},signal);
  if(native.nr?.status!=='ok')errors.push('NR');
  for(const p of native.nr?.proposals??[]){
   if(!['accept','review'].includes(p.decision))continue;
   const radius=Math.min(...(p.rasterShape??[]))/pageScale;
   sites.push(...mapSites(image,[...(p.centers??p.frameCenters??[]),...(p.decimals??[])].map(([x,y])=>({
    x:x/pageScale,y:y/pageScale,radius,kind:'nr',projected:!p.completeOutlines}))));
  }
 }catch{signal.throwIfAborted();errors.push('NR');}
 const distinct=[];
 for(const p of sites)if(!distinct.some(q=>p.kind===q.kind&&Math.hypot(q.x-p.x,q.y-p.y)<1))distinct.push(p);
 return {sites:distinct,errors};
}
async function composite(image,record,signal,name,hide,view,hints){
 let audit=null;
 if(view){
  audit=auditView(view==='accepted'?null:toGrayImage(image),{...record,hints:record?.hints??hints},view);
  record={sites:audit.sites,mode:audit.label,complete:true};
 }
 const {width,height}=image;
 const existing=record?.sites??[];
 const missing=['mc','nr'].filter(k=>!existing.some(s=>s.kind===k));
 const {sites,errors}=record?.complete?{sites:existing,errors:[]}:await detect(image,signal,existing);
 const shown=hide?sites.filter(p=>!p.projected):sites;
 const {data,counts:c}=maskSites(image,shown);
 const mode=record?.complete?record.mode:existing.length?record.mode+(missing.length?' / '+missing.join('+')+' probe':''):'Detection only';
 const label=view&&view!=='accepted'?name+' / '+mode+' / '+shown.length+' sites / Text '+audit.rejections.filter(p=>p.reason==='text').length+' / '+(audit.rejections.some(p=>p.reason==='unpaired')?'Unpaired':'Outside layout')+' '+audit.rejections.filter(p=>p.reason!=='text').length:name+'   /   '+mode+'   /   MC '+c.mc+'   NR '+c.nr+(hide?'   Hidden projections '+(sites.length-shown.length):'   Projected '+c.projected)+
  (c.invalid?'   Invalid '+c.invalid:'')+(errors.length?'   Failed '+errors.join('/'):'');
 const canvas=document.createElement('canvas');
 try{
  canvas.width=width;canvas.height=height;
  canvas.getContext('2d').putImageData(new ImageData(data,width,height),0,0);
  const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.98));
  if(jpeg?.type!=='image/jpeg')throw Error('JPEG export unavailable');
  return {width,height,jpeg,label,rejections:audit?.rejections??[],warning:!!(errors.length||c.invalid||(!shown.length&&view!=='rejected'))};
 }finally{canvas.width=canvas.height=1;}
}
const button=title=>{const b=document.createElement('button');b.type='button';b.textContent=title;return b;};
export function pixelControls(form){
 const controls=document.createElement('div'),note=document.createElement('p'),out=document.createElement('div');
 controls.className=out.className='controls';note.className='hint';note.role='status';
 const writing=button('Prepare handwriting PDF and JPEGs'),start=button('Prepare bubble audit'),stop=button('Cancel audit');
 const help='Run Mark by recurring bubbles for separate candidate, accepted and rejected views. Standard audits may use fresh detection. Files contain confidential scan fragments. Keep them local.';
 const view=document.createElement('select');
 view.setAttribute('aria-label','Bubble audit view');
 for(const [n,title] of [['accepted','Accepted geometry'],['raw','Raw candidates'],['rejected','Rejected and unpaired']])view.add(new Option(title,n));
 view.hidden=true;

 const hide=document.createElement('input'),label=document.createElement('label');
 hide.type='checkbox';label.append(hide,' Exclude projected sites');
 controls.append(writing,view,start,stop,label);form.after(controls,note,out);
 let controller,records=new Map(),urls=[];
 const submit=form.querySelector('button[type=submit]'),second=form.querySelector('#collective-mark');
 function reset(clear=true){
  controller?.abort();controller=null;
  urls.forEach(url=>URL.revokeObjectURL(url));urls=[];out.replaceChildren();
  stop.hidden=true;second.disabled=submit.disabled=start.disabled=hide.disabled=false;note.textContent=help;
  if(clear){writing.hidden=true;writing.disabled=false;records=new Map();view.hidden=true;view.value='accepted';}

  view.disabled=false;hide.disabled=!view.hidden&&view.value!=='accepted';
 }
 reset();
 function link(blob,name,title,mode){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);urls.push(a.href);a.download=mode==='writing'?'handwriting-'+name:'bubble-audit-'+(records.collective?view.value+'-':'')+name;a.textContent=title;
  out.append(a);
 }
 view.onchange=hide.onchange=()=>reset(false);
 stop.onclick=()=>controller?.abort();
 writing.onclick=()=>prepare(true);
 start.onclick=()=>prepare(false);
 async function prepare(hand){
  const key=form.elements.key.files[0],stack=form.elements.stack.files[0];
  if(!key||!stack){note.textContent='Select both PDFs first.';return;}
  reset(false);
  const job=controller=new AbortController(),signal=job.signal;
  second.disabled=submit.disabled=start.disabled=hide.disabled=true;stop.hidden=false;
  const pages=[],mode=hand?'writing':records.collective?view.value:null;
  writing.disabled=true;
  view.disabled=true;
  const prefix=mode?mode+'-':'';

  try{
   if(mode==='writing'){
    if(!records.pageCount||!records.get(0)?.complete)throw Error('Complete recurring layout pairing first.');
    for(let i=1;i<=records.pageCount;i++){
     signal.throwIfAborted();
     note.textContent='Preparing handwriting '+i+' of '+records.pageCount+'…';
     pages.push(await writingPage(records.get(i),i));
    }
   }else for(const file of [key,stack]){
    const pdf=await openPdf(file,signal);
    try{
     if(!pages.length&&pdf.count!==1)throw Error('Choose a one-page key.');
     for(let i=1;i<=pdf.count;i++){
      signal.throwIfAborted();
      const index=pages.length,name=index?'Student '+i:'Answer key';
      note.textContent='Preparing '+name+(index?' of '+pdf.count:'')+'...';
      const image=await pdf.render(i);
      pages.push(await composite(image,records.get(index),signal,name,hide.checked&&(!mode||mode==='accepted'),mode,records.hints));
     }
    }finally{await pdf.close();}
   }
   signal.throwIfAborted();
   if(mode==='writing')link(auditPdf(pages),'students.pdf','Download handwriting PDF - all students',mode);
   else {
   link(auditPdf(pages),'all.pdf','Download PDF - key and all students');
   link(auditPdf(pages.slice(1)),'students.pdf','Students PDF');
   link(auditPdf(pages.slice(0,1)),'key.pdf','Key PDF');
   }
   if(mode==='rejected'){
    const rows=['Page,X px,Y px,Radius px,Reason'];
    pages.forEach((p,i)=>p.rejections.forEach(q=>rows.push([i||'Key',q.x,q.y,q.radius,q.reason].join(','))));
    link(new Blob([rows.join('\r\n')],{type:'text/csv'}),'reasons.csv','Download rejection reasons CSV');
   }
   const zip=button('Prepare all JPEGs as ZIP');
   zip.onclick=async()=>{
    zip.disabled=true;
    try{
     const file=await jpegZip(pages,signal,mode==='writing'?1:0);
     if(!zip.isConnected)return;
     link(file,'images.zip','Download all JPEGs (ZIP)',mode);zip.remove();
    }catch{zip.textContent='ZIP unavailable. Use individual JPEGs.';}
   };
   out.append(zip);
   const select=document.createElement('select');select.setAttribute('aria-label','JPEG page');
   pages.forEach((p,i)=>select.add(new Option(p.label,String(i))));
   const jpg=button('Download selected JPEG');
   jpg.onclick=()=>{
    const i=Number(select.value),a=document.createElement('a');
    a.href=URL.createObjectURL(pages[i].jpeg);urls.push(a.href);
    const page=i+Number(mode==='writing');
    a.download=(hand?'handwriting-':'bubbles-'+prefix)+(page?'student-'+String(page).padStart(3,'0'):'key')+'.jpg';a.click();
   };
   const clear=button('Clear audit files');
   clear.onclick=()=>reset(false);select.style.maxWidth='100%';
   out.append(select,jpg,clear);
   note.textContent=pages.length+' pages. '+pages.filter(p=>p.warning).length+' with missing data or detection errors. '+(mode==='writing'?'Student inputs only. The key uses bubbles.':mode&&mode!=='accepted'?'Candidate locations only.':hide.checked?'Projected sites excluded.':'Projected counts included in totals.')+' Keep files confidential.';
  }catch(e){if(controller===job)note.textContent=signal.aborted?'Audit canceled.':'Audit stopped at page '+(pages.length+1)+'. '+e.message;}
  finally{if(controller===job){controller=null;writing.disabled=start.disabled=view.disabled=false;hide.disabled=!!mode&&mode!=='accepted';stop.hidden=true;second.disabled=submit.disabled=false;}}
 };
 return {reset,begin(){start.disabled=hide.disabled=true;return records;},finish(){
  view.hidden=!records.collective;
  writing.hidden=![...records.values()].some(r=>r.writing?.length);
  view.value=records.collective&&!records.get(0)?.complete?'raw':'accepted';
  if(records.collective)note.textContent='Use the handwriting button for student boxes. Choose a view for the bubble audit. Accepted geometry uses recorded sites only. Unpaired pages have no accepted sites. Rejected and unpaired includes a reasons CSV. Keep all files local.';
  start.disabled=false;hide.disabled=!!records.collective&&view.value!=='accepted';
 }};
}
