import test from 'node:test';
import assert from 'node:assert/strict';
import {readIndependentKey} from '../alberta-scanner-test/src/scanner-key-reader.js';
const matrix=[1,0,0,0,1,0,0,0,1];
const choice=(symbol,x,y)=>({symbol,x,y,radius:7,provenance:'measured'});
const student={id:'MC1',kind:'mc',choices:['A','B','C','D'].map((s,j)=>choice(s,25+j*26,25))};
const key={...student,choices:student.choices.map(c=>({...c,x:c.x+25,y:c.y+40}))};
const nr={id:'NR1',kind:'nr',slots:Array.from({length:4},(_,j)=>({id:'NR1.'+(j+1),choices:Array.from({length:10},(_,d)=>choice(String(d),25+j*26,65+d*23))}))};
const keyNr={...nr,slots:nr.slots.map(s=>({...s,choices:s.choices.map(c=>({...c,x:c.x+25,y:c.y+40}))}))};
const profile={components:[{kind:'mc',items:[student]},{kind:'nr',items:[nr]}]};
const geometry={authorization:'geometry-proposal-only',mc:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:[key]}]},nr:{status:'review',authorization:'geometry-proposal-only',blocks:[{items:[keyNr]}]}};
function image(items,selected,gray=35){
 const width=180,height=380,values=new Uint8Array(width*height).fill(255);
 for(const item of items){
  const groups=item.kind==='mc'?[item.choices]:item.slots.map(s=>s.choices);
  for(let j=0;j<groups.length;j++)for(const c of groups[j]){
   const mark=(selected[item.id]?.[j]??'').includes(c.symbol);
   for(let y=Math.floor(c.y-9);y<=c.y+9;y++)for(let x=Math.floor(c.x-9);x<=c.x+9;x++){
    const d=Math.hypot(x-c.x,y-c.y);
    if(d>=c.radius-.9&&d<=c.radius+.9)values[y*width+x]=20;
    if(mark&&d<c.radius-.9)values[y*width+x]=gray;
   }
  }
 }
 return {width,height,values};
}
const run=(marks,gray=35,blankMarks={})=>readIndependentKey({profile,geometry,keyGray:image([key,keyNr],marks,gray),keyMatrix:matrix,blankGray:image([student,nr],blankMarks),blankMatrix:matrix});
test('clear independent MC and NR',()=>{
 const r=run({MC1:['C'],NR1:['1','2','3','']});
 assert.equal(r.status,'review');assert.equal(r.items[0].rawText,'C');assert.equal(r.items[1].rawText,'123 ');
});
test('double mark withheld',()=>{
 const r=run({MC1:['AC'],NR1:['1','2','3','']});assert.equal(r.items[0].review,true);assert.equal(r.items[0].rawText,null);
});
test('blank MC not invented',()=>assert.equal(run({MC1:[''],NR1:['1','2','3','']}).items[0].status,'blank'));
test('contaminated baseline withheld',()=>assert.ok(run({MC1:['C'],NR1:['1','2','3','']},35,{MC1:['C']}).items[0].reasons.includes('unreliable-blank-baseline')));
