// UX research model. All captures, recognition and storage acknowledgements are simulated.
// No actual image processing, app storage, network access, or student records.
const IDS=[...Array.from({length:14},(_,i)=>'MC'+(i+1)),...Array.from({length:4},(_,i)=>'NR'+(i+1))];
const KEY=['B','C','C','D','D','C','D','B','C','D','A','B','D','B','1357','113','327','156'];
const SAMPLE=['B','C','B','D','C','C','A','B','C','D','A','B','C','B','1357','123','327','158'];
const copy=x=>JSON.parse(JSON.stringify(x));
const valid=(id,v)=>typeof v==='string'&&(id.startsWith('MC')?/^[A-D]$/.test(v):/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(v)&&v.length<=4);
const blankKey=()=>Object.fromEntries(IDS.map(id=>[id,'']));
const demoKey=()=>Object.fromEntries(IDS.map((id,i)=>[id,KEY[i]]));
function initial(){return {screen:'home',assessment:{id:'mock-physics',name:'Physics — B2, B1/3',version:'D',layoutRev:1,keyRev:1,key:demoKey()},draft:null,batch:null,pending:null,results:[],sequence:0,error:null,notice:null};}
function ready(a){return !!a&&IDS.every(id=>valid(id,a.key[id]))}
function allMapped(d){return !!d&&d.pose==='supported'&&d.issues.every(q=>q.resolved)&&d.mc===14&&d.nr===4}
function read(s){return s.pending&&s.pending.status==='read'}
function score(s){if(!read(s))return null;const p=s.pending;return IDS.reduce((n,id)=>n+Number(p.responses[id]===p.key[id]),0)}
function unresolved(s){return read(s)?s.pending.flags.filter(f=>!f.resolved):[]}
function transition(state,e){
 const s=copy(state);s.error=null;s.notice=null;
 const fail=m=>({...state,error:m,notice:null});
 const guard=()=>s.pending?'Finish, park or discard the current sheet first.':null;
 switch(e.type){
 case 'home': if(s.pending&&!s.pending.parked)return fail('Finish or park this sheet first.');s.screen='home';break;
 case 'prepare':if(guard())return fail(guard());s.draft={name:'Physics — B2, B1/3',version:'D',pose:null,mc:0,nr:0,issues:[],key:blankKey(),keyConfirmed:false,keyMode:null};s.screen='import';break;
 case 'import':if(s.screen!=='import'||!s.draft)return fail('Open assessment setup first.');s.draft.pose='supported';s.draft.mc=14;s.draft.nr=4;s.draft.issues=e.scenario==='clean'?[]:[{id:'NR1–NR4',text:'Four inferred NR grids',resolved:false},{id:'MC10–MC14',text:'Check numbering in right column',resolved:false}];s.screen='mapping';break;
 case 'resolveMap':if(s.screen!=='mapping'||!s.draft?.issues.some(x=>x.id===e.id))return fail('Select a mapping issue.');s.draft.issues.find(x=>x.id===e.id).resolved=true;break;
 case 'mappingDone':if(s.screen!=='mapping'||!allMapped(s.draft))return fail('Confirm all flagged mapping regions first.');s.screen='key';break;
 case 'keyMock':if(s.screen!=='key'||!s.draft)return fail('Review mapping first.');s.draft.key=demoKey();s.draft.keyMode='simulated scan';s.draft.keyConfirmed=false;break;
 case 'keyManual':if(s.screen!=='key'||!s.draft)return fail('Review mapping first.');s.draft.keyMode='manual';s.draft.keyConfirmed=false;break;
 case 'keyEdit':if(s.screen!=='key'||!s.draft||!IDS.includes(e.id)||typeof e.value!=='string')return fail('Invalid key field.');s.draft.key[e.id]=e.value.trim().toUpperCase();s.draft.keyConfirmed=false;break;
 case 'keyConfirm':if(s.screen!=='key'||!allMapped(s.draft)||!IDS.every(id=>valid(id,s.draft.key[id])))return fail('Check all 18 key answers first.');s.draft.keyConfirmed=true;s.screen='save';break;
 case 'draftField':if(s.screen!=='save'||!s.draft||!['name','version'].includes(e.field)||typeof e.value!=='string')return fail('Invalid assessment field.');s.draft[e.field]=e.value;break;
 case 'saveAssessment':if(s.screen!=='save'||!allMapped(s.draft)||!s.draft.keyConfirmed||!IDS.every(id=>valid(id,s.draft.key[id]))||!e.name?.trim()||e.name.trim().length>80||!e.version?.trim())return fail('Confirm the mapping, key and assessment name.');s.assessment={id:'mock-new-'+(++s.sequence),name:e.name.trim(),version:e.version.trim(),layoutRev:1,keyRev:1,key:copy(s.draft.key)};s.batch=null;s.draft=null;s.screen='home';s.notice='Demo assessment saved in this session.';break;
 case 'cancelSetup':if(!['import','mapping','key','save'].includes(s.screen))return fail('No setup is open.');s.draft=null;s.screen='home';break;
 case 'scan':if(s.pending)return fail('Resolve the current capture first.');if(!ready(s.assessment))return fail('Prepare a complete key first.');if(!s.batch)s.batch={id:'batch-'+(++s.sequence),assessmentId:s.assessment.id,layoutRev:s.assessment.layoutRev,keyRev:s.assessment.keyRev,key:copy(s.assessment.key)};s.screen='capture';break;
 case 'capture':if(s.screen!=='capture'||!s.batch||s.pending)return fail('Start a marking session first.');if(!['clean','ambiguous','pose','wrong'].includes(e.scenario))return fail('Choose a demonstration case.');
 s.pending={id:'sheet-'+(++s.sequence),assessmentId:s.batch.assessmentId,layoutRev:s.batch.layoutRev,keyRev:s.batch.keyRev,key:copy(s.batch.key),scenario:e.scenario,status:['pose','wrong'].includes(e.scenario)?'retake':'read',responses:Object.fromEntries(IDS.map((id,i)=>[id,SAMPLE[i]])),flags:e.scenario==='ambiguous'?[{id:'MC3',reason:'Two possible marks',resolved:false},{id:'NR2',reason:'Unclear digit',resolved:false}]:[],parked:false};
 if(s.pending.status==='retake'){s.pending.responses=null;s.pending.flags=[];s.screen='recovery'}else{s.screen='review';if(e.scenario==='ambiguous'){s.pending.responses.MC3=null;s.pending.responses.NR2=null;}}break;
 case 'resolve':if(s.screen!=='review'||!read(s)||!unresolved(s).some(f=>f.id===e.id)||!(e.value===''||valid(e.id,e.value)))return fail('Choose a valid response or explicit blank.');s.pending.responses[e.id]=e.value;s.pending.flags.find(f=>f.id===e.id).resolved=true;break;
 case 'corners':if(s.screen!=='recovery'||s.pending?.scenario!=='pose'||s.pending.status!=='retake')return fail('Corner adjustment cannot bypass incompatible geometry.');s.screen='corners';break;
 case 'checkCorners':if(s.screen!=='corners'||s.pending?.scenario!=='pose')return fail('No corner correction is available.');if(!e.pass){s.screen='recovery';s.notice='Recheck still failed; retake required.';break;}s.pending.status='read';s.pending.responses=Object.fromEntries(IDS.map((id,i)=>[id,SAMPLE[i]]));s.pending.flags=[];s.screen='review';break;
 case 'retake':if(!s.pending||!['review','recovery','corners'].includes(s.screen))return fail('No capture to replace.');s.pending=null;s.screen='capture';break;
 case 'park':if(!s.pending||!['review','recovery','corners'].includes(s.screen))return fail('No pending capture.');s.pending.parked=true;s.screen='home';break;
 case 'resume':if(s.screen!=='home'||!s.pending?.parked)return fail('No parked capture.');s.pending.parked=false;s.screen=s.pending.status==='retake'?'recovery':'review';break;
 case 'discard':if(!s.pending||e.confirm!==true)return fail('Confirm discarding this capture.');s.pending=null;s.screen='home';break;
 case 'saveResult':if(s.screen!=='review'||!read(s)||unresolved(s).length||!s.batch||s.pending.assessmentId!==s.batch.assessmentId||s.pending.layoutRev!==s.batch.layoutRev||s.pending.keyRev!==s.batch.keyRev||!IDS.every(id=>s.pending.responses[id]===''||valid(id,s.pending.responses[id])))return fail('Resolve all flagged responses before saving.');
 if(e.storage==='fail')return fail('Result not saved. The pending sheet is retained; retry.');
 if(e.storage!=='ok')return fail('Await storage acknowledgement.');
 if(s.results.some(r=>r.id===s.pending.id))return fail('This result was already saved.');
 s.results.push({id:s.pending.id,assessmentId:s.pending.assessmentId,layoutRev:s.pending.layoutRev,keyRev:s.pending.keyRev,score:score(s),total:IDS.length,responses:copy(s.pending.responses)});s.pending=null;s.screen=e.next?'capture':'home';s.notice='Demo result saved in this session.';break;
 case 'results':if(s.pending&&!s.pending.parked)return fail('Park the current capture first.');s.screen='results';break;
 case 'end':if(s.pending)return fail('Resolve the pending sheet before ending the session.');s.batch=null;s.screen='home';break;
 default:return fail('Unknown action.');
 }return s;
}


function audit(){
 const checks=[];const ck=(n,v)=>{checks.push({name:n,pass:!!v});if(!v)throw Error(n)};
 const run=(s,...es)=>es.reduce(transition,s),e=type=>({type});
 let a=run(initial(),e('prepare'),{type:'import',scenario:'review'},e('mappingDone'));ck('unresolved mapping blocks progress',a.screen==='mapping'&&a.error);
 a=run(a,{type:'resolveMap',id:'NR1–NR4'},{type:'resolveMap',id:'MC10–MC14'},e('mappingDone'),e('keyConfirm'));ck('missing key blocks progress',a.screen==='key'&&a.error);
 a=run(a,e('keyMock'),e('keyConfirm'),{type:'saveAssessment',name:'Physics practice',version:'D'});ck('setup complete',a.screen==='home'&&ready(a.assessment)&&!a.batch);
 let b=run(a,e('scan'),{type:'capture',scenario:'clean'});ck('scan pinned layout/key',b.pending.layoutRev===b.assessment.layoutRev&&b.pending.keyRev===b.assessment.keyRev);
 ck('clean score 12/18',score(b)===12);
 b=run(b,{type:'saveResult',storage:'fail',next:true});ck('storage failure retains pending',b.pending&&b.results.length===0);
 b=run(b,{type:'saveResult',storage:'ok',next:true});ck('durable ack advances',b.screen==='capture'&&!b.pending&&b.results.length===1);
 b=run(b,{type:'saveResult',storage:'ok',next:true});ck('duplicate save blocked',b.results.length===1&&b.error);
 b=run(b,{type:'capture',scenario:'ambiguous'},{type:'saveResult',storage:'ok',next:true});ck('unresolved answers block save',b.screen==='review'&&b.results.length===1&&b.error);
 b=run(b,{type:'resolve',id:'MC3',value:'Z'});ck('invalid correction blocked',unresolved(b).length===2);
 b=run(b,{type:'resolve',id:'MC3',value:'B'},{type:'resolve',id:'NR2',value:'123'},{type:'saveResult',storage:'ok',next:true});ck('review then advance',b.results.length===2&&b.screen==='capture');
 b=run(b,{type:'capture',scenario:'wrong'},e('corners'));ck('incompatible geometry no corner bypass',b.screen==='recovery'&&b.error&&b.pending.responses===null);
 b=run(b,{type:'saveResult',storage:'ok',next:true});ck('rejected registration no grade',b.results.length===2&&b.error);
 b=run(b,e('retake'),{type:'capture',scenario:'pose'},e('corners'),{type:'checkCorners',pass:false});ck('failed corner recheck remains rejected',b.screen==='recovery'&&b.pending.status==='retake');
 b=run(b,e('corners'),{type:'checkCorners',pass:true});ck('successful simulated recheck permits review',b.screen==='review'&&read(b));
 b=run(b,e('park'),e('scan'));ck('park blocks duplicate capture',b.screen==='home'&&b.pending.parked&&b.error);
 b=run(b,e('prepare'));ck('park blocks assessment switch',b.screen==='home'&&b.error);
 b=run(b,e('resume'),{type:'saveResult',storage:'ok',next:false});ck('resume original sheet and save',b.results.length===3&&!b.pending&&b.screen==='home');
 b=run(b,e('end'));ck('end session preserves results',!b.batch&&b.results.length===3);
 let c=run(initial(),e('scan'),{type:'capture',scenario:'wrong'},{type:'discard',confirm:false});ck('discard requires confirmation',c.pending&&c.error);
 c=run(c,{type:'discard',confirm:true});ck('explicit discard',!c.pending&&c.results.length===0);
 let d=run(initial(),e('prepare'),{type:'import',scenario:'clean'},e('mappingDone'),e('keyMock'),{type:'keyEdit',id:'NR1',value:'12345'},e('keyConfirm'));ck('invalid numeric format blocked',d.screen==='key'&&d.error);
 let parked=run(initial(),e('scan'),{type:'capture',scenario:'pose'},e('park'),e('results'),e('home'));ck('parked capture results navigation',parked.screen==='home'&&parked.pending.parked&&!parked.error);
 let draft=run(initial(),e('prepare'),{type:'import',scenario:'clean'},e('mappingDone'),e('keyMock'),e('keyConfirm'),{type:'draftField',field:'name',value:'Edited name'},{type:'saveAssessment',name:'',version:'D'});ck('validation retains entered draft',draft.screen==='save'&&draft.draft.name==='Edited name'&&draft.error);
 return checks;
}

const checks=audit(); console.log(JSON.stringify({passed:checks.length,total:checks.length,checks},null,2));
