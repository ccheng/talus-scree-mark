import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as current from './name-fusion84.js'
import * as previous from '../desk84-3e21/name-fusion84.js'
const row=(text,extra={})=>({check:true,name:'Paper 1',nameRead:{text,...extra},cells:[{score:1,value:'A'}]})
const roster=['Noor Davis','Liam Gray','Avery Brooks']
test('highest-ranked candidate survives all qualification vetoes',()=>{
 const cases=[
  {rows:[row('NOD')],names:roster,reason:'Low similarity'},
  {rows:[row('ALEXANDER LEE')],names:['Alexander Lee','Alexander Lea'],reason:'Similar roster candidates'},
  {rows:[row('NOOR DAVIS'),row('NOOR DAVIS')],names:roster,reason:'Competing paper'},
  {rows:[row('NOOR DAVIS'),{check:false,name:'Davis, Noor'}],names:roster,reason:'Already confirmed on another paper'},
  {rows:[row('X')],names:['A','B'],reason:'Low similarity'},
 ]
 for(const {rows,names,reason} of cases){
  const snapshot=structuredClone(rows)
  const {suggestions,ranks,picks}=current.rosterSuggestions(rows,names)
  assert.equal(suggestions[0].index,ranks[0][0].index)
  assert.equal(suggestions[0].name,ranks[0][0].name)
  assert.ok(suggestions[0].reasons.includes(reason))
  assert.equal(suggestions[0].qualified,false);assert.equal(picks[0],-1)
  assert.deepEqual(rows,snapshot)
 }
})
test('no evidence never fabricates a best name; qualified match stays preselected',()=>{
 for(const text of ['', '???','Paper 12','Student 23','123','  ']){
  const r=current.rosterSuggestions([row(text)],roster)
  assert.equal(r.suggestions[0],null);assert.equal(r.picks[0],-1)
 }
 assert.equal(current.rosterSuggestions([row('NOOR DAVIS')],[]).suggestions[0],null)
 assert.equal(current.rosterSuggestions([{...row('NOOR DAVIS'),check:false}],roster).suggestions[0],null)
 const q=current.rosterSuggestions([row('DAVIS NOOR')],roster)
 assert.equal(q.suggestions[0].name,'Noor Davis');assert.equal(q.suggestions[0].qualified,true);assert.equal(q.picks[0],0)
 for(const extra of [{bubbles:'NOOR DAVIS'},{writing:'NOOR DAVIS'}])assert.equal(current.rosterSuggestions([row('',extra)],roster).suggestions[0].name,'Noor Davis')
})
test('ranking, fusion and old qualification unchanged for usable evidence',()=>{
 const samples=['NOORDAVIS','NOOR D?VIS','DAVIS NOOR','LIA','AVRYBROKS','X','MIA LEE','JOSE O NEIL']
 const names=[...roster,'Noor Davxs','Mia Lee','Mia Lea','José O’Neil']
 for(const text of samples){
  const r=row(text,{writing:text.slice(1),bubbles:text})
  assert.deepEqual(current.rankRoster(r.nameRead,names),previous.rankRoster(r.nameRead,names))
  assert.deepEqual(current.rosterSuggestions([r],names).picks,previous.rosterSuggestions([r],names).picks)
  assert.deepEqual(current.fuseName([...text].map(letter=>({letter,state:'clear'})),text,[]),previous.fuseName([...text].map(letter=>({letter,state:'clear'})),text,[]))
 }
})
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
const between=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
function harness(rows,list){
 let output='',alerts=[],saves=0,selects=rows.map(()=>({value:'-1'})),input={value:list.join('\n'),setCustomValidity(v){this.error=v},reportValidity(){},focus(){},addEventListener(){}}
 const a={rows,roster:list,log:[],sample:true}
 const ctx={a,rosterNames:[],nameFusion84:current,identityQueue84:false,busy:false,esc:v=>String(v??'').replaceAll('<','&lt;'),button:(n,action)=>'<button onclick="'+action+'">'+n+'</button>',displayName84:r=>r.name,editableName84:r=>r.name,modal:(title,body)=>{output=body},$:()=>input,document:{querySelectorAll:()=>selects},alert:s=>alerts.push(s),log:s=>a.log.push(s),closeModal(){},change(){saves++},save:async()=>{saves++},render(){},note(){},glyphDetails:()=>'',fusionDetails84:()=>'',recognitionDetails84:()=>''}
 vm.createContext(ctx)
 vm.runInContext(between('function norm(','function similarity(')+between('function rosterMatchLabel84(','function putCells81(')+between('function confirmName(','let nameProof84=')+between('async function commitName(','async function nameOCR('),ctx)
 return {a,ctx,selects,input,alerts,get output(){return output},get saves(){return saves}}
}
test('actual bulk UI shows weak ranked candidate as selectable without committing it',()=>{
 const h=harness([row('NOD'),row('???')],roster)
 h.ctx.smartRoster()
 assert.match(h.output,/1 closest-name suggestions · 0 qualified/)
 assert.match(h.output,/Closest: Noor Davis/);assert.match(h.output,/Low similarity/)
 assert.match(h.output,/No usable name evidence/)
 assert.match(h.output,/selectRosterSuggestion84\(0,0\)/)
 assert.doesNotMatch(h.output,/value="0" selected/)
 assert.equal(h.a.rows[0].check,true);assert.equal(h.saves,0)
 h.ctx.selectRosterSuggestion84(0,0)
 assert.equal(h.selects[0].value,'0');assert.equal(h.a.rows[0].check,true)
 h.ctx.applyMatches();assert.equal(h.a.rows[0].name,'Noor Davis');assert.equal(h.a.rows[0].check,false)
 assert.deepEqual(h.a.rows[0].cells,[{score:1,value:'A'}]);assert.equal(h.saves,1)
})
test('bulk duplicate selection and already confirmed identity are rejected before mutation',()=>{
 const h=harness([row('NOD'),row('NOOR DAVIS')],roster);h.ctx.smartRoster()
 h.selects[0].value=h.selects[1].value='0';h.ctx.applyMatches()
 assert.match(h.alerts[0],/assigned twice/);assert.equal(h.saves,0);assert.ok(h.a.rows.every(r=>r.check))
 const j=harness([row('NOD'),{check:false,name:'Davis, Noor'}],roster);j.ctx.smartRoster()
 j.selects[0].value='0';j.ctx.applyMatches();assert.match(j.alerts[0],/already confirmed/);assert.equal(j.saves,0)
})
test('individual editor exposes weak candidate and refuses duplicate confirmed identity',async()=>{
 const h=harness([row('NOD'),{check:false,name:'Davis, Noor'}],roster)
 h.ctx.confirmName(0)
 assert.match(h.output,/Closest roster name: Noor Davis/);assert.match(h.output,/Already confirmed on another paper/);assert.match(h.output,/useName84\(this\)/)
 h.input.value='Noor Davis';await h.ctx.commitName(0)
 assert.match(h.input.error,/already confirmed/);assert.equal(h.a.rows[0].check,true);assert.equal(h.saves,0)
 h.input.value='Liam Gray';await h.ctx.commitName(0)
 assert.equal(h.a.rows[0].check,false);assert.equal(h.a.rows[0].name,'Liam Gray');assert.equal(h.saves,1)
})
