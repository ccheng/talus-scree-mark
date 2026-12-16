// Only the exact pages inspected in this dialog may leave a print hold.
export function approvedPage(p,confirmation){
 if(!p.reading||confirmation?.batchConfirmed!==true||confirmation.excluded.has(p.page))return false;
 if(p.evidence==='inspect')return confirmation.inspected.has(p.page);
 return ['inconclusive','consistent'].includes(p.evidence);
}
export function inspector({sheets,renderPage,signal,showImage,element,agree}){
 const box=element('section'),note=element('p'),selector=element('select'),view=element('div');
 const inspect=element('button','Inspect page'),decision=element('button');
 const inspected=new Set(),excluded=new Set();
 const held=p=>excluded.has(p.page)||p.evidence==='inspect'&&!inspected.has(p.page);
 const ordered=[...sheets].sort((a,b)=>Number(held(b))-Number(held(a)));
 selector.setAttribute('aria-label','Student page');
 inspect.type=decision.type='button';decision.hidden=true;
 function refresh(){
  const n=sheets.filter(held).length;
  note.textContent=n?n+' aligned page(s) on hold. Inspect them now or leave their scores blank.':'All aligned pages included. You can exclude a page below.';
  for(const [i,p] of ordered.entries()){
   const o=selector.options[i]??element('option');
   o.value=String(p.page);
   o.textContent='Page '+p.page+(held(p)?' · held':' · included')+(p.evidence==='inspect'?' · '+(p.recoveredPose?'alignment recovered':'check print'):'');
   if(!o.parentNode)selector.append(o);
  }
 }
 let turn=0,current=null;
 const clear=()=>{turn++;current=null;decision.hidden=true;view.replaceChildren();};
 selector.onchange=clear;
 inspect.onclick=async()=>{
  clear();const token=turn,p=ordered[selector.selectedIndex];
  view.textContent='Loading page…';
  try{
   const image=await renderPage(p.page);
   if(token!==turn||signal.aborted||!box.isConnected)return;
   view.replaceChildren(showImage(image,'Page '+p.page+' · compare version, row order and alignment against the key.'));
   current=p;decision.hidden=false;
   decision.textContent=held(p)?'I checked this page against the key. Include it':'Exclude this page';
  }catch{if(token===turn)view.textContent='Preview unavailable. Retry or cancel to check the original PDF.';}
 };
 decision.onclick=()=>{
  if(!current||current!==ordered[selector.selectedIndex])return;
  if(held(current)){excluded.delete(current.page);inspected.add(current.page);}
  else{excluded.add(current.page);inspected.delete(current.page);}
  agree.checked=false;clear();refresh();
 };
 refresh();box.append(note,selector,inspect,view,decision);
 return {box,inspected,excluded};
}
