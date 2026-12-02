import {infer,fixture,evaluate} from './engine.mjs';
const modes=['seed','raw','patch','edge','hybrid','fusion'];
for(const level of [.5,1,1.5]){const f=fixture(827+level*10,level);const row={level};for(const mode of modes){const q=infer(f.reference,f.photo,f.groups,{mode});row[mode]={...evaluate(q,f.truth),matches:q.matches};}row.oracle=evaluate(infer(f.reference,f.photo,f.groups,{mode:'hybrid',oracle:f.oracle}),f.truth);console.log(JSON.stringify(row));}
