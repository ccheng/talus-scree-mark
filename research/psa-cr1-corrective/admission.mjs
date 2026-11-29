export function admissionTests(lat,c,map){
 const gs=Array.from({length:40},(_,i)=>[39+i%4*48,116+Math.floor(i/4)*36,10,14,Math.floor(i/4),1,.6,Math.floor(i/4),3]);
 const g=lat.reconstructWithConsensus(gs,240,480),a=c.evaluateProposal(g,gs);
 const structure={...g,radius:9,headerVerified:true,decimalSupported:true,decimalEvidence:[null,{x:87,y:80,radius:7,r:-1},{x:135,y:80,radius:7,r:-1},null],automaticAcceptance:false};
 const region={x:10,y:20,width:80,height:160};
 const ok={...a,structure},checks=[],ck=(name,value)=>{checks.push({name,pass:!!value});if(!value)throw Error(name)};
 const mapped=c.guardedMapping(ok,region,map);ck('actual mapper returns 42 provisional inferred positions',mapped?.slots.flatMap(s=>s.choices).length===42&&mapped.slots.flatMap(s=>s.choices).every(s=>s.provenance==='inferred'));
 const bad=gs.map((v,i)=>i===13?[...v.slice(0,4),7,1,.6,7,3]:v);
 const b=c.evaluateProposal(lat.reconstructWithConsensus(bad,240,480),bad);
 ck('one positive contradiction blocks actual mapper',b.status==='blocked-symbols'&&c.guardedMapping({...b,structure},region,map)===null);
 ck('uncertainty blocks actual mapper',c.guardedMapping({...ok,semantic:{...ok.semantic,uncertain:[3]}},region,map)===null);
 ck('geometry review blocks actual mapper',c.guardedMapping({...ok,geometry:{status:'nonlinear-review'}},region,map)===null);
 ck('missing audit blocks actual mapper',c.guardedMapping({...ok,semantic:undefined},region,map)===null);
 ck('duplicate site index blocks actual mapper',c.guardedMapping({...ok,semantic:{...ok.semantic,sites:[ok.semantic.sites[1],...ok.semantic.sites.slice(1)]}},region,map)===null);
 ck('stale center correspondence blocks actual mapper',c.guardedMapping({...ok,structure:{...structure,centers:[[0,0],...structure.centers.slice(1)]}},region,map)===null);
 ck('mapper geometry validation still enforced',c.guardedMapping(ok,{...region,width:12},map)===null);
 ck('missing decimal preserves existing targeted repair contract',c.guardedMapping({...ok,structure:{...structure,decimalSupported:false,decimalEvidence:[null,structure.decimalEvidence[1],null,null]}},region,map)?.missingDecimals===1);
 return checks;
}