// Research-only semantic evidence adapters. No automatic admission.
function instrumentSemanticLattice(s){
 const change=(a,b)=>{if(s.split(a).length!==2)throw Error('semantic lattice contract '+a);s=s.replace(a,b);};
 change('function reconstruct(glyphs,w,h,{maxSeeds=25000,consensus=false}={}){','function reconstruct(glyphs,w,h,{maxSeeds=25000,consensus=false,trace=()=>{}}={}){');
 change('const us=cluster(horizontal),vs=cluster(vertical);','const us=cluster(horizontal),vs=cluster(vertical);trace({kind:"pitch",horizontal:horizontal.length,vertical:vertical.length,us,vs});');
 change('return {m,matches,wrong,rows,cols,score,scale,primary};','const result={m,matches,wrong,rows,cols,score,scale,primary};trace({kind:"candidate",...result});return result;');
 change('if(rival)return {status:', 'if(rival)trace({kind:"rival",best,rival});if(rival)return {status:');
 return s;
}
function instrumentSemanticGeometry(s){
 const a='function auditGeometry(grid,audit){',b="const affine=cv('affine'),quadratic=cv('quadratic');";
 if(s.split(a).length!==2||s.split(b).length!==2)throw Error('semantic geometry contract');
 return s.replace(a,'function auditGeometry(grid,audit,trace=()=>{}){').replace(b,b+'trace({kind:"cross-validation",affine,quadratic,maxResidual:max,witnesses:sites.length});');
}
function semanticControls(reconstruct,shadow,auditSites,auditGeometry,shadowGeometry){
 const plans=['ordinary','missing','contradiction','competing','extra-column','warped'],out=[];
 for(const kind of plans){
  const glyphs=[],truth=Array.from({length:40},(_,i)=>[80+(i%4)*24,80+Math.floor(i/4)*25]),push=(x,y,d)=>glyphs.push([x,y,9,12,d,.22,.55,d,1.2]);
  for(let i=0;i<40;i++){const c=i%4,r=Math.floor(i/4),[x,y]=truth[i];if(kind==='missing'&&i%5===0)continue;push(x+(kind==='warped'?2.2*((r-4.5)/4.5)**2:0),y,kind==='contradiction'&&i%11===0?(r+1)%10:r);}
  if(kind==='competing')for(let i=0;i<40;i++)push(truth[i][0]+155,truth[i][1],Math.floor(i/4));
  if(kind==='extra-column')for(let r=0;r<10;r++)push(80+4*24,80+r*25,r);
  const trace=[],a=reconstruct(glyphs,400,400),b=shadow(glyphs,400,400,{trace:x=>trace.push(x)});
  if(JSON.stringify(a)!==JSON.stringify(b))throw Error('lattice parity '+kind);
  const cs=trace.filter(t=>t.kind==='candidate'),best=[...cs].sort((a,b)=>b.score-a.score)[0],max=best?.score??null;
  let geometry=null;if(a.status==='provisional'){const audit=auditSites(a,glyphs),g=[],x=auditGeometry(a,audit),y=shadowGeometry(a,audit,t=>g.push(t));if(JSON.stringify(x)!==JSON.stringify(y))throw Error('geometry parity');geometry={status:x.status,trace:g.map(t=>({witnesses:t.witnesses,maxResidual:t.maxResidual,affine:t.affine&&{rms:t.affine.rms,max:t.affine.max},quadratic:t.quadratic&&{rms:t.quadratic.rms,max:t.quadratic.max}}))};}
  out.push({kind,status:a.status,reason:a.reason??null,glyphs:glyphs.length,evaluated:cs.length,below24:cs.filter(t=>t.matches.length<24).length,bestScore:max,bestMatches:best?.matches.length??null,bestWrong:best?.wrong.length??null,rival:trace.some(t=>t.kind==='rival'),geometry});
 }return out;
}
export {instrumentSemanticLattice,instrumentSemanticGeometry,semanticControls};
