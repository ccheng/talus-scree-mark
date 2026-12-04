function rankHypotheses(candidates,counts=null,{beamWidth=128,lambda=.18}={}){
 const admissible=candidates.filter(c=>c.ringEvidence>=.7&&c.symbolEvidence>=.65&&!c.hardContradiction);
 const conflicts=(a,b)=>a.id===b.id||a.region===b.region||a.kind===b.kind&&a.number===b.number&&Number.isInteger(a.number);
 const score=(s)=>s.evidence-(counts?lambda*(Math.abs(s.mc-counts.mc)+Math.abs(s.nr-counts.nr)):0);
 let beam=[{chosen:[],mc:0,nr:0,evidence:0}];
 for(const c of admissible){
  const extra=beam.filter(s=>!s.chosen.some(x=>conflicts(x,c))).map(s=>({chosen:[...s.chosen,c],mc:s.mc+Number(c.kind==='mc'),nr:s.nr+Number(c.kind==='nr'),evidence:s.evidence+c.weight}));
  beam=[...beam,...extra].sort((a,b)=>score(b)-score(a)||b.evidence-a.evidence).slice(0,beamWidth);
 }
 return {status:"review-only",excluded:candidates.filter(c=>!admissible.includes(c)).map(c=>c.id),alternatives:beam.slice(0,5).map(s=>({ids:s.chosen.map(c=>c.id),mc:s.mc,nr:s.nr,score:score(s),imageEvidence:s.evidence,missing:counts?{mc:Math.max(0,counts.mc-s.mc),nr:Math.max(0,counts.nr-s.nr)}:null}))};
}
function countCases(){
 const q=(id,kind,number,region,weight,ringEvidence=.95,symbolEvidence=.95,hardContradiction=false)=>({id,kind,number,region,weight,ringEvidence,symbolEvidence,hardContradiction});
 const candidates=[q("m1","mc",1,"a",1),q("m2","mc",2,"b",1),q("n1","nr",1,"c",1),q("m3","mc",3,"d",.06),q("n2","nr",2,"d",.12),q("fake","nr",3,"e",10,.4),q("wrong-symbol","nr",4,"f",10,.99,.99,true)];
 const cases=[["no-count",null],["true-count",{mc:3,nr:1}],["wrong-overcount",{mc:6,nr:4}],["wrong-undercount",{mc:1,nr:0}]];
 return cases.map(([name,count])=>({name,count,result:rankHypotheses(candidates,count)}));
}
export {rankHypotheses,countCases};
