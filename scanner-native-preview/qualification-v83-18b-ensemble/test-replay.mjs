import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {ensembleEvidence,observe,diagnosticRow,recordReads} from './diagnostic.js';
import {ensemble} from '../v73/src/scanner-ensemble-v68.js';
import {character69} from '../v73/src/scanner-character-v69.js';
import {arbitrate} from '../v73/src/scanner-hybrid-v72.js';
import {rank73} from '../v73/src/scanner-supervised-v73.js';
import {compare73} from '../v73/src/scanner-sequence-v73.js';
import {align} from '../v73/src/scanner-slots-v69.js';
import {modeRow,summarize,rowsOf} from './modes.js';
import {assets,build} from './offline-manifest.js';
const sha=a=>createHash('sha256').update(a).digest('hex');
const alphabet='0123456789. X',classes=['0','1','2','3','4','5','6','7','8','9','.','blank','other'];
const keys=['raw','padded','attenuated','full','two','four','eight','fourteen','normalized'];
function dist(index,n,confidence=.98){return Array.from({length:n},(_,i)=>i===index?confidence:(1-confidence)/(n-1))}
function pose(label,score){return [label===' '?'blank':label,score]}
const count={v68:0,v69:0,v72:0,v73:0};
function fixture(word,caseNo){
 const positions=[...word];
 const slots=positions.map((x,j)=>({kind:x===' '?'blank':'ink',frameLines:2,distribution:dist(alphabet.indexOf(x),13,.85+.01*j),cnn:pose(x,.94),tiny:{label:x===' '?'blank':x,confidence:.98,status:x===' '?'blank-evidence':'glyph'},hog:{label:x===' '?'blank':x,confidence:.97,distribution:dist(alphabet.indexOf(x),13,.97)},linear:{label:x===' '?'blank':x,confidence:.96,distribution:dist(alphabet.indexOf(x),13,.96)}}));
 const raw=positions.map(x=>({cnn:[pose(x,.94),pose(x,.96)],tiny:[...Array(4)].map(()=>[...pose(x,.97),x===' '?'blank-evidence':'glyph'])}));
 const reads=Object.fromEntries(keys.map((k,i)=>{
  let value=i===0&&caseNo%2===0?'9812':word.trim();if(i===1&&caseNo%3===0)return [k,null];
  return [k,{sequence:value,confidence:.93-i*.005,tokens:[...value].map((label,j)=>({label,score:.94,step:3+j*4,x:(j+.5)/4,scores:dist(alphabet.indexOf(label),11,.94)}))}]
 }));
 const evidence=positions.map(x=>({state:x===' '?'blank':'ink',reason:x==='.'?'dot':'dark',largest:x===' '?0:60,dust:1}));
 const digits=positions.map(x=>dist(Math.max(0,Number(x)||0),10,.90));
 return {input:{slots,raw,reads,evidence},digits};
}
for(const [i,word] of ['1234','5721','643 ','9081','12.5','7   ','98  ','2222'].entries()){
 const {input,digits}=fixture(word,i),b={};
 const stack=ensemble(input),character=character69(input),v72=arbitrate(input,character,digits),v73=rank73(compare73(input));
 ensembleEvidence(b,input);observe(b,'ensembleOutputs',{stack,character,v72,v73});
 // The same private JSON download serialization boundary.
 const roundTrip=JSON.parse(JSON.stringify(diagnosticRow(b))),exact=roundTrip.ensembleInput,expected=roundTrip.ensembleOutputs;
 assert.deepEqual(exact, input);
 assert.deepEqual(ensemble(exact),expected.stack);count.v68++;
 assert.deepEqual(character69(exact),expected.character);count.v69++;
 assert.deepEqual(arbitrate(exact,expected.character,expected.v72.digits),expected.v72);count.v72++;
 assert.deepEqual(rank73(compare73(exact)),expected.v73);count.v73++;
 for(const [k,v] of Object.entries(exact.reads))assert.deepEqual(align(v),roundTrip.alignedEmissions[k]);
 // Prove copy kept evidence unaffected when upstream values change.
 input.raw[0].cnn[0][1]=0; input.slots[0].distribution[0]=0;
 assert.deepEqual(diagnosticRow(b).ensembleInput,exact);
}
// Verify private data on a mode-row with an identifiable synthetic diagnostic string.
const acquisition={diagnostic:{privateSentinel:'PRIVATE-SYNTHETIC-DO-NOT-SHARE',numericFrames:[{scores:Array(11).fill(.06)}]},originals:[],regions:[]},decision={value:'1234',method:'bubbles',sources:['OMR','OMR','OMR','OMR']};
const r=modeRow({q:{id:'NR1'},item:{effective:'1234',pending:false,points:1},reading:{hand:{status:'verified',aligned:true,slots:[]}},candidate:decision,prior:decision,omr:decision,handwriting:decision,acquisition,capture:()=>({crop:'PRIVATE-CROP'})});
assert.ok(JSON.stringify(r).includes('PRIVATE-SYNTHETIC-DO-NOT-SHARE'));
const publicReport=JSON.stringify(summarize([r]));
assert.ok(!publicReport.includes('PRIVATE-SYNTHETIC-DO-NOT-SHARE')&&!publicReport.includes('PRIVATE-CROP')&&!publicReport.includes('1234'));
assert.equal(JSON.parse(publicReport).nr.omr.automatic,1);
// exact local manifest identities.
for(const [f,d] of Object.entries(assets))assert.equal(sha(fs.readFileSync(new URL(f,import.meta.url))),d,f);
assert.equal(sha(JSON.stringify(assets)).slice(0,24),build);
console.log('PASS actual pinned V68/V69/V72/V73 output replay across private JSON export:',count);
console.log('PASS aligned emissions, detached clones, synthetic diagnostic data remains absent from counts, all asset SHA256 identities');
