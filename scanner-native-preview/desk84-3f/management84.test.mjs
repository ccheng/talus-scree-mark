import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import * as m from './management84.js'
import * as nameFusion84 from './name-fusion84.js'

const q={id:'NR1',key:'410 ',part:0,type:'NR',module:'M',outcome:'O',level:'PR'}
const arow={name:'Synthetic A',check:true,refs:{0:[7,2]},nameRead:{text:'Synthetic A',image:'data:image/png;base64,AAAA'},cells:[{value:'416 ',score:0,adjudication84:{response:'416 '},image:'original',before:{value:'416 ',score:null}}],previous:{refs:{0:[4,1]}}}
const brow={name:'Synthetic B',check:true,refs:{0:[2,1]},cells:[{value:'410 ',score:1,trace:{reader:'frozen'}}]}
const version=(version,rows,offset)=>({version,parts:1,rows,qs:[q],offset,keyIndex:offset,next:1,standalone:true,log:[{text:'Earlier '+version,date:1}],bin:[],date:2})
function fixture(){return structuredClone({...version('A',[arow],0),id:'desk',title:'Assessment',fileCount:9,archive:true,roster:['Synthetic B','Synthetic A'],removed:['shared'],others:[version('B',[brow],3),version('C',[],6)]})}
test('delete nonactive version preserves exact active evidence, roster, file index, all other versions',()=>{
 const root=fixture(),original=structuredClone(root),next=m.deleteVersion(root,1,42)
 assert.deepEqual(root,original);assert.deepEqual(m.versions(next).map(m.label),['A','C'])
 assert.deepEqual(next.rows,root.rows);assert.deepEqual(next.qs,root.qs);assert.deepEqual(next.others[0],root.others[1])
 assert.equal(next.id,root.id);assert.equal(next.title,root.title);assert.equal(next.fileCount,9)
 assert.deepEqual(next.roster,root.roster);assert.deepEqual(next.removed,root.removed);assert.equal(next.archive,true)
 assert.deepEqual(next.log.slice(0,-1),root.log);assert.match(next.log.at(-1).text,/Deleted version B · 1 papers/)
})
test('delete active version promotes sibling intact even when it references a deleted version file',()=>{
 const root=fixture(),next=m.deleteVersion(root,0,42)
 assert.equal(next.version,'B');assert.deepEqual(next.rows,root.others[0].rows);assert.equal(next.rows[0].refs[0][0],2)
 assert.equal(next.keyIndex,3);assert.equal(next.offset,3);assert.equal(next.fileCount,9);assert.equal(next.id,'desk')
 assert.deepEqual(next.roster,root.roster);assert.deepEqual(next.others,[root.others[1]])
 assert.deepEqual(next.log.slice(0,-1),root.others[0].log)
})
test('last remaining version and invalid targets cannot be deleted',()=>{
 const root=fixture();assert.throws(()=>m.deleteVersion({...root,others:[]},0),/Keep at least/)
 for(const i of [-1,1.5,3,undefined])assert.throws(()=>m.deleteVersion(root,i),/no longer exists/)
})
test('deletion summary includes removed papers, manual zero, and pending marks',()=>{
 const root=fixture();root.bin=[arow];root.rows.push({cells:[{score:null}]})
 assert.deepEqual(m.deletionSummary(root),{papers:2,removedPapers:1,keyPages:1,keyedQuestions:1,recordedMarks:1,pending:1})
})
test('archive and unarchive are non-destructive and assessment-wide',()=>{
 const a=fixture(),before=structuredClone(a),b=m.setArchived(a,false,20),c=m.setArchived(b,true,a.date)
 assert.deepEqual(a,before);assert.deepEqual(c,a);assert.equal(b.archive,false);assert.equal(b.date,20)
})
test('Raw is default, explicitly selected formats persist, corrupt preference falls back',()=>{
 for(const v of [undefined,null,'','bogus'])assert.equal(m.scorePreference(v),'Raw')
 for(const v of ['Raw','Fraction','Percent'])assert.equal(m.scorePreference(v),v)
})
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8')
const get=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)))
const ctx={
 a:fixture(),lib:[],tab:'Results',scope:'all',filter:'',format:'Raw',temporary:false,
 versions:(v=ctx.a)=>m.versions(v),label:m.label,management84:m,nameFusion84,
 ready:()=>true,holds:()=>[],norm:x=>x.toLowerCase(),group:q=>JSON.stringify([q.module,q.outcome,q.level,q.type]),qname:q=>q.id,
 possible:(g,v=ctx.a)=>g.length,groups:()=>[[0]],score:(row,g)=>row.cells[g[0]].score,
 adjudication84:{response:c=>c.adjudication84?.response??c.value},
 esc:x=>String(x),flag:x=>x,button:(t,action)=>'<button onclick="'+action+'">'+t+'</button>',goto:()=>'',render:()=>{},save:()=>{},
 activate:k=>{const root=ctx.a,vs=m.versions(root);ctx.a={...vs[k],id:root.id,roster:root.roster,others:vs.filter((_,i)=>i!==k)}},
 confirmName:i=>{ctx.opened={version:ctx.a.version,name:ctx.a.rows[i].name}},
 localStorage:{setItem:(k,v)=>ctx.pref=[k,v]},go:t=>ctx.tab=t
}
vm.createContext(ctx)
vm.runInContext(get('function editableName84(','function confirmName(')+get('function reviewCounts84(','function assessmentContext84(')+get('let immediateDecision84=','function finishDecision84(')+get('function reportScope84','function review(){')+get('function resultBody84','function groupDetail')+get('function combinedData','let scope=')+get('function checkAllName84','function openAll')+get('function library(){','async function archiveDesk84'),ctx)
test('single-version Marks and Responses expose actionable Check name and raw zero',()=>{
 ctx.a=fixture();ctx.a.others=[];ctx.scope='all'
 for(const audit of [false,true])assert.match(ctx.matrix(audit),/onclick="confirmName\(0\)">Check name/)
 assert.match(ctx.matrix(false),/>0<\/button>/)
 assert.doesNotMatch(ctx.matrix(true),/copyCol\(/)
})
test('combined row identity action opens correct nonactive version and does not restrict report scope',()=>{
 ctx.a=fixture();ctx.scope='all'
 assert.match(ctx.combined(false),/onclick="checkAllName84\(0,false\)">Check name/)
 assert.match(ctx.combined(true),/onclick="checkAllName84\(0,true\)">Check name/)
 ctx.checkAllName84(0,false)
 assert.deepEqual(ctx.opened,{version:'B',name:'Synthetic B'});assert.equal(ctx.scope,'all')
})
test('results scope selection explicitly selects a version and switches back to all',()=>{
 ctx.a=fixture();ctx.scope='all'
 assert.match(ctx.reportScope84(),/All versions/);assert.match(ctx.reportScope84(),/Version B/)
 ctx.chooseReportScope84(1);assert.equal(ctx.a.version,'B');assert.equal(ctx.scope,'local')
 ctx.chooseReportScope84(-1);assert.equal(ctx.scope,'all')
})
test('provisional name action targets other version even with no active unchecked name',()=>{
 ctx.a=fixture();ctx.a.rows[0].check=false;ctx.scope='all'
 assert.match(ctx.resultStatus84(),/reviewResults84\('names'\)/)
 ctx.reviewResults84('names');assert.deepEqual(ctx.opened,{version:'B',name:'Synthetic B'})
})
test('format preference is saved without affecting recognition or scores',()=>{
 ctx.chooseFormat84('Percent');assert.deepEqual(ctx.pref,['desk-score-format-84','Percent']);assert.equal(ctx.format,'Percent')
 ctx.chooseFormat84('Raw');assert.equal(ctx.format,'Raw')
})
test('library splits active and archived with reversible action in correct section',()=>{
 ctx.a=fixture();ctx.lib=[ctx.a,{...fixture(),archive:false,title:'Active copy'}]
 const text=ctx.library()
 const [active,archived]=text.split('Archived assessments')
 assert.match(active,/Active copy/);assert.match(active,/>Archive<\/button>/)
 assert.match(archived,/Unarchive/);assert.doesNotMatch(archived,/Active copy/)
})
