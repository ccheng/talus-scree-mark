import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as nameFusion84 from './name-fusion84.js'
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
const slice=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to,html.indexOf(from)+from.length))
const sources=[
 slice('function editableName84(','function confirmName('),
 slice('let immediateDecision84=','function finishDecision84('),
 slice('function papers()','function findName()'),
 slice('function reviewHeader(','function wrRows()'),
 slice('function matrix(','function groupDetail('),
 slice('function combined(audit','let scope='),
]
const one=(name)=>{const start=html.indexOf('function '+name+'(');assert.ok(start>=0,name);const end=html.indexOf('\n}',start);return html.slice(start,end+2)}
sources.push(one('csv'),one('exportAll'),one('nrEvidenceCSV84'))
const q={id:'NR1',type:'NR',part:0,key:'1234',module:'M',level:'PR',outcome:'O'}
const rows=[
 {check:true,name:'JO?N LEE????',nameRead:{text:'JO?N LEE????',bubbles:'JO?N LEE????'},cells:[{score:1,value:'1234',method:'Bubbles'}]},
 {check:true,name:'????',nameRead:{text:'????',bubbles:'????'},cells:[{score:0,value:'9876',method:'Bubbles'}]},
 {check:false,name:'José O’Neil-Smith',cells:[{score:null,value:'',method:'Review'}]}
]
const a={rows,qs:[q],next:1,parts:1,sample:true}
const original=JSON.stringify(a)
const groups=()=>[[0]],score=r=>r.cells[0].score??''
const vals=rows.map((r,i)=>({r,i,v:a,map:new Map([['M',[0]]])}))
let downloads=[]
const context={a,nameFusion84,groups,score,filter:'',search:'',format:'Raw',scope:'all',esc:x=>String(x??''),button:x=>'<button>'+x+'</button>',range:n=>Array.from({length:n},(_,i)=>i),paperActions84:()=>'',flag:x=>x,possible:()=>1,qname:q=>q.id,heading:()=> 'M',scoreFormat84:()=>'',adjudication84:{response:c=>c.value,legacySourceAudit:()=>({})},versions:()=>[a],ready:()=>true,label:()=> 'A',reportModules84:()=>'',combinedMaximum84:()=>'',combinedData:()=>({cols:[['M','M']],rows:vals}),allValue:x=>score(x.r),download:(data,name)=>downloads.push({data,name})}
const api=vm.runInNewContext(sources.join('\n')+';({displayName84,editableName84,papers,reviewHeader,matrix,combined,csv,exportAll,nrEvidenceCSV84})',context)
test('all ordinary identity displays share the existing veneer and preserve unresolved paper numbers',()=>{
 assert.equal(api.editableName84(rows[0]),'JO N LEE')
 assert.equal(api.displayName84(rows[0],0),'JO N LEE')
 assert.equal(api.displayName84(rows[1],1),'Paper 2')
 assert.equal(api.editableName84(rows[1]),'')
 assert.equal(api.displayName84(rows[2],2),'José O’Neil-Smith')
 assert.equal(api.reviewHeader(0,q),'JO N LEE · NR1')
 for(const out of [api.papers(),api.matrix(false),api.matrix(true),api.combined(false),api.combined(true)]) {
  assert.match(out,/JO N LEE/);assert.match(out,/Paper 2/);assert.match(out,/José O’Neil-Smith/);assert.doesNotMatch(out,/JO\?N|\?\?\?\?/)
 }
 assert.equal(JSON.stringify(a),original)
})
test('search follows rendered identity rather than raw recognition',()=>{
 context.search='jo n lee';const out=api.papers();assert.match(out,/JO N LEE/);assert.doesNotMatch(out,/Paper 2|José/)
 context.search=''
})
test('single-version and combined exports match result presentation and keep marks, recorded responses and identity status',()=>{
 downloads=[]
 api.csv(false);api.csv(true);api.exportAll(false);api.exportAll(true);api.nrEvidenceCSV84()
 assert.equal(downloads.length,5)
 for(const {data} of downloads){assert.match(data,/"JO N LEE"/);assert.match(data,/"Paper 2"/);assert.match(data,/"José O’Neil-Smith"/);assert.doesNotMatch(data,/JO\?N|\?\?\?\?/)}
 assert.match(downloads[0].data,/"JO N LEE","1"/)
 assert.match(downloads[0].data,/"Paper 2","0"/)
 assert.match(downloads[0].data,/"José O’Neil-Smith",""/)
 assert.match(downloads[1].data,/"1234"/)
 assert.match(downloads[2].data,/"JO N LEE","A","Check","1"/)
 assert.match(downloads[2].data,/"José O’Neil-Smith","A","Confirmed",""/)
 assert.equal(JSON.stringify(a),original)
})
