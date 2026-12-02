// RRE-23g: compare complementary readers; not an acceptance policy for production.
function compareReaders(f,api,prepare,predict,evaluate,nodes,weights,t){
 const rows=evaluate(f,api,prepare,predict,nodes,weights,t),eye=[1,0,0,0,1,0,0,0,1],ref=api.gray.toGrayImage(f.blank),photo=api.gray.toGrayImage(f.photo),components=api.base.measureNumericalBlankInk(ref,eye,f.profile.components);
 const items=components.flatMap(b=>b.items),reads=nodes.map(x=>api.base.readBubbleRegions(photo,[1,0,x[0],0,1,x[1],0,0,1],items));
 const sig=x=>JSON.stringify([x.status,x.rawText,x.symbol,x.review,x.slots?.map(s=>[s.status,s.symbol,s.review])]);
 const union=(a,b)=>a===null?b:b===null?a:a===b?a:null;
 return rows.map((r,j)=>{const legacyConsensus=reads.every(a=>sig(a[j])===sig(reads[0][j]))&&!reads[0][j].review?r.legacy:null;
 return {...r,legacyConsensus,agreement:r.joint!==null&&legacyConsensus===r.joint?r.joint:null,complement:union(legacyConsensus,r.joint)};
 });
}
function summarizeReaders(sheets){
 const methods=["legacy","legacyConsensus","joint","agreement","complement"],out={};
 for(const method of methods){const tally={mc:{correct:0,wrong:0,review:0},nr:{correct:0,wrong:0,review:0},validNR:{correct:0,wrong:0,review:0},invalidNR:{withheld:0,accepted:0},wholeClean:{exact:0,total:0}};
 for(const sheet of sheets){const items=sheet.items;let whole=true;
 for(const r of items){const a=r[method],valid=r.kind==="mc"||r.valid===true,match=valid&&a===r.truth,review=a===null;const k=review?"review":match?"correct":"wrong";tally[r.kind][k]++;if(r.kind==="nr"){if(valid)tally.validNR[k]++;else tally.invalidNR[review?"withheld":"accepted"]++;}if(!match)whole=false;}
 if(items.every(r=>r.kind==="mc"||r.valid)){tally.wholeClean.total++;if(whole)tally.wholeClean.exact++;}
 }out[method]=tally;}
 return out;
}
export {compareReaders,summarizeReaders};
