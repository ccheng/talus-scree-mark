import {test} from 'node:test';
import {makeFixture,fonts} from './fixtures/cr2-semantic-fixtures.mjs';
import {enrollSemanticReferences,copySemanticReferences,inspectSemanticIdentity} from '../app/src/semantic-registration.js';
import {enrollPrintedLandmarks} from '../app/src/printed-landmarks.js';
import {createMarkerlessProfile} from '../app/src/profile-authoring.js';
import {profileRecord} from '../app/src/profile-store.js';
import {readProfileSheet} from '../app/src/profile-omr.js';
import {registerMarkerless} from '../app/src/markerless-registration.js';
export function runCr2({makeFixture,fonts,enrollSemanticReferences,copySemanticReferences,inspectSemanticIdentity,enrollPrintedLandmarks,createMarkerlessProfile,profileRecord,readProfileSheet,registerMarkerless}){
const rows=[],assertions=[],check=(name,pass)=>{assertions.push({name,pass:!!pass});if(!pass)throw Error(name)};
const batch={profileId:'p',revision:1};
for(let font=0;font<fonts.length;font++){
 const blank=makeFixture(fonts[font],{landmarks:true});
 const refs=enrollSemanticReferences(blank.gray,blank.matrix,blank.components),landmarks=enrollPrintedLandmarks(blank.gray,blank.matrix,blank.page,blank.components);
 const profile=createMarkerlessProfile({id:'p',revision:1,name:'Authored CR2',page:blank.page,components:blank.components,semanticReferences:refs,printedLandmarks:landmarks});
 check('enrollment font '+font,refs.length===2&&refs.every(r=>r.sites.length>=24)&&landmarks.length>=10);
 check('profile storage roundtrip '+font,JSON.stringify(createMarkerlessProfile(profileRecord(profile)).semanticReferences)===JSON.stringify(refs));
 const configs=[...['clean','filled','shadow','partial','occluded','swapped'].map(mode=>({mode,shift:0,scale:3})),...[1.5,3,4,5].flatMap(shift=>['filled','swapped'].map(mode=>({mode,shift,scale:3}))),...[2,4].flatMap(scale=>['filled','swapped'].map(mode=>({mode,shift:3,scale})))];
 for(const cfg of configs){
  const q=makeFixture(fonts[font],{...cfg,landmarks:true});
  const start=Date.now(),x=readProfileSheet(q.image(),profile,{corners:q.corners,batch}),ms=Date.now()-start;
  const row={font,...cfg,status:x.status,path:x.registration.cornerPath??null,reason:x.registration.reasons[0]??null,identity:x.registration.diagnostics?.semanticIdentity?.status??null,items:x.items.length,ms,fit:x.registration.diagnostics?.semanticFit??null};rows.push(row);
  if(cfg.mode==='swapped')check('reject swapped '+JSON.stringify([font,cfg]),x.status==='retake'&&x.items.length===0);
  else check('valid '+JSON.stringify([font,cfg]),x.status==='read'&&x.items.length===2&&(!cfg.shift||row.path==='printed-feature-fit'));
 }
 const q=makeFixture(fonts[font],{mode:'filled',landmarks:true});
 const noBatch=readProfileSheet(q.image(),profile,{corners:q.corners,batch:{profileId:'wrong',revision:1}});
 check('batch mismatch '+font,noBatch.status==='retake'&&noBatch.items.length===0);
 const legacy=createMarkerlessProfile({...profile,semanticReferences:undefined});
 const prior=readProfileSheet(q.image(),legacy,{corners:q.corners,batch});
 check('legacy compatibility '+font,prior.status==='read'&&prior.registration.diagnostics.semanticIdentity.status==='unavailable');
 const bad=JSON.parse(JSON.stringify(refs));bad[0].sites[0].mask='z'.repeat(64);let rejected=false;
 try{copySemanticReferences(bad,profile.components);}catch{rejected=true;}check('invalid reference '+font,rejected);
}
return {rows,assertions};
}
test('CR2 integrated authored raster registration and safety regression',()=>runCr2({makeFixture,fonts,enrollSemanticReferences,copySemanticReferences,inspectSemanticIdentity,enrollPrintedLandmarks,createMarkerlessProfile,profileRecord,readProfileSheet,registerMarkerless}));
