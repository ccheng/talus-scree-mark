import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as nameFusion84 from './name-fusion84.js'
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8')
const source=html.slice(html.indexOf('function editableName84('),html.indexOf('function confirmName('))
const editable=vm.runInNewContext(source+';editableName84',{nameFusion84})
const row=(text,extra={})=>({check:true,name:'Paper 1',nameRead:{text,bubbles:text},...extra})
test('trailing ambiguity removed even when it originally defeated provisional gating',()=>assert.equal(editable(row('LIAM?????????')),'LIAM'))
test('interior ambiguity becomes a space without concatenating letters',()=>assert.equal(editable(row('JO?N??LEE???')),'JO N  LEE'))
test('bubble-derived automatic input contains only uppercase letters and spaces',()=>assert.equal(editable(row('jO-hN?L3EE')),'JO HN L EE'))
test('all ambiguity or missing/empty evidence never fabricates a name',()=>{
 for(const v of ['????','',' '])assert.equal(editable(row(v)),'')
 assert.equal(editable({check:true,name:'Student 12'}),'')
})
test('confirmed and roster names remain authoritative; roster scoring and raw evidence unchanged',()=>{
 const r=row('JO?N???'),before=JSON.stringify(r),scores=nameFusion84.rankRoster(r.nameRead,['John','Joan'])
 assert.equal(editable(r),'JO N')
 assert.equal(JSON.stringify(r),before)
 assert.deepEqual(nameFusion84.rankRoster(r.nameRead,['John','Joan']),scores)
 assert.equal(editable({...r,check:false,name:'José O’Neil-Smith'}),'José O’Neil-Smith')
 assert.ok(html.includes("rosterSuggestions(a.rows,roster)"))
 assert.ok(html.includes("esc(read.text||'—')"))
 assert.ok(html.includes("function useName84(b){$('#person').value=b.textContent}"))
})
test('OCR-only punctuation preserved by existing provisional cleaner; unknowns become spaces',()=>{
 assert.equal(editable({check:true,name:'Paper 1',nameRead:{text:"ANNE-MARIE O'NEIL??"}}),"ANNE-MARIE O'NEIL")
 assert.equal(editable(row('',{name:'LIAM??'})),'LIAM')
})
