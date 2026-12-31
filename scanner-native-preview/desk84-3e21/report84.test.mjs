import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const get=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)))
const code=get('function editableName84(','function confirmName(')+get('function score(', 'function resultBody84(')+get('function nrEvidenceCSV84(', 'async function fresh(')+get('function combinedData(', 'function combined(')+get('function exportAll(', 'function fileRef(')
const nameFusion84=await import('./name-fusion84.js')
const nrUI84=await import('./nr-editor84.js')
const adjudication84=await import('./adjudication84.js')
const qs=[{id:'NR1',type:'NR',part:0,key:'410 ',module:'M',outcome:'O',level:'PR'},{id:'NR2',type:'NR',part:0,key:'2.22',module:'N',outcome:'O',level:'PR'}]
const row=(name,cells)=>({name,cells})
const a={title:'Synthetic',version:'A',sample:true,qs,rows:[row('=Name',[{value:'416 ',score:0,method:'Teacher transcription',originalBubble:'416 ',suggestion:'410 ',edit:'416 ',confirmedBubble:'416 '},{value:'2.22',score:null,held:true,method:'Held'}])],others:[{version:'B',sample:true,qs,rows:[row('Second',[{value:'410 ',score:1,method:'bubbles'},{value:'2.22',score:1,method:'bubbles'}])]}]}
const group=q=>JSON.stringify([q.module,q.outcome,q.level,q.type])
let result
const s={a,filter:'',format:'Raw',scope:'local',nameFusion84,nrUI84,adjudication84,download:(data,name)=>{result={data,name}},versions:(v=a)=>[v,...(v.others||[])],label:v=>v.version,ready:()=>true,norm:x=>x.toLowerCase(),group,qname:q=>q.id,possible:g=>g.length,groups:()=>a.qs.flatMap((q,j)=>s.filter&&q.module!==s.filter?[]:[[j]]),mcRules:{modes:{}},alert:msg=>{throw Error(msg)}}
vm.createContext(s);vm.runInContext(code,s)
test('local marks CSV distinguishes a raw zero from empty held mark and neutralizes formula names',()=>{
 s.filter='';s.scope='local';s.csv(false);assert.equal(result.name,'marks.csv');assert.match(result.data,/"'=Name","0",""$/)
})
test('module filter applied to local marks and response exports',()=>{
 s.filter='M';s.csv(false);assert.match(result.data,/"'=Name","0"$/);assert.doesNotMatch(result.data,/"N · O · PR · NR"/)
 s.csv(true);assert.match(result.data,/"410 ","416 ","416 ","Teacher transcription","0"/);assert.doesNotMatch(result.data,/NR2/)
})
test('combined results aligns module, keeps RAW zero and preserves identity label',()=>{
 s.filter='M';s.scope='all';s.exportAll(false);assert.equal(result.name,'all-results.csv')
 assert.match(result.data,/"'=Name","A","Confirmed","0"/);assert.match(result.data,/"Second","B","Confirmed","1"/)
})
test('NR evidence export obeys module and active/all scope, includes independent readings',()=>{
 s.filter='M';s.scope='local';s.nrEvidenceCSV84();assert.match(result.data,/"'=Name","A","1","NR1","416 ","410 ","416_","416_","0"/)
 assert.doesNotMatch(result.data,/Second|NR2/)
 s.scope='all';s.nrEvidenceCSV84();assert.match(result.data,/"Second","B","1","NR1"/)
})

test('new adjudication is exported as an authoritative response, not a verified source',()=>{
 const c=a.rows[0].cells[0];const before=structuredClone(c)
 try{
  const fresh={value:'410 ',suggestion:'410 ',score:null,method:'review'}
  adjudication84.confirmResponse(fresh,qs[0],'416_')
  a.rows[0].cells[0]=fresh;s.filter='M';s.scope='local';s.nrEvidenceCSV84()
  assert.match(result.data,/"410 ","410 ","","","0","Teacher transcription","416 "/)
  s.csv(true);assert.match(result.data,/"410 ","410 ","416 ","Teacher transcription","0"/)
 }finally{a.rows[0].cells[0]=before}
})
