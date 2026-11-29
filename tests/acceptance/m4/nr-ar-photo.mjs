// Existing independently-authored synthetic photo fixtures; no private sheet data.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createClassifier,locateDigits,reconstructWithConsensus,corroborate} from '../../../app/src/psa-nr/semantic-lattice.js';
import {ellipseCandidates} from '../../../app/src/psa-nr/pixels.js';
import {discoverCorrective,auditSites,extractInterior,ringGlyphs} from '../../../app/src/psa-nr/semantic-corrective.js';
import {corroborateStructure} from '../../../app/src/psa-nr/semantic-structure.js';
import {structuralProposal} from '../../../app/src/psa-nr/structural-recovery.js';
import {hog324} from '../../../app/src/psa-nr/hog.js';
import {infer} from '../../../app/src/cpas-recognition/digit-cnn.js';
import {rectifiedRegion} from '../../../app/src/psa-nr-discovery.js';
import {semanticRecoveryRegion} from '../../../app/src/semantic-page-recovery.js';
import {resolveSemanticOutput} from '../../../app/src/semantic-review.js';
import {pageTransform} from '../../../app/src/markerless-registration.js';

const folder=resolve('tests/acceptance/m4/fixtures');
const {blank,components}=JSON.parse(readFileSync(resolve(folder,'numerical-oracle.json')));
const bytes=execFileSync('python3',['-c',"from PIL import Image; import sys; sys.stdout.buffer.write(Image.open(sys.argv[1]).convert('RGBA').tobytes())",resolve(folder,blank.file)],{maxBuffer:30_000_000});
const image={id:blank.file,width:blank.width,height:blank.height,pixels:new Uint8ClampedArray(bytes)};
const page={width:612,height:792,orientation:'portrait',units:'pt',origin:'top-left'};
const matrix=pageTransform(page,blank.corners);
const asset=(p)=>readFileSync(resolve('app/assets',p));
const floats=p=>{const b=asset(p),v=new DataView(b.buffer,b.byteOffset,b.byteLength);return Float32Array.from({length:b.byteLength/4},(_,i)=>v.getFloat32(i*4,true));};
const classify=createClassifier({hog324,infer,bank:floats('psa-mc/glyph-bank.f32'),weights:floats('cpas/adapted.f32'),labels:JSON.parse(asset('psa-mc/glyph-bank.json')).labels});
for(const block of components.filter(b=>b.kind==='nr')){
 const region=semanticRecoveryRegion(block.bounds,page,components.filter(b=>b!==block).map(b=>b.bounds));
 if(!region){console.log(JSON.stringify({id:block.items[0].id,status:'unsafe-region'}));continue;}
 const {pixels,width,height}=rectifiedRegion(image,matrix,region,3);
 const t=performance.now();
 const production=discoverCorrective(pixels,width,height,classify,{locateDigits,reconstructWithConsensus,ellipseCandidates,corroborate,corroborateStructure});
 const direct=locateDigits(pixels,width,height,classify),ring=ringGlyphs(pixels,width,height,classify,ellipseCandidates);
 const geometry=structuralProposal(pixels,width,height,{status:'unresolved'},direct,ring,{auditSites,extractInterior,classify});
 const mapping=resolveSemanticOutput(geometry,region,3);
 const prodMapping=resolveSemanticOutput(production,region,3);
 const truth=block.items[0].slots;
 const proposal=mapping?.structuralDraft?.mapping??mapping;
 const errors=proposal?.slots?.flatMap((s,c)=>s.choices.map(q=>{const p=truth[c].choices.find(p=>p.symbol===q.symbol);return Math.hypot(q.x-p.x,q.y-p.y);}));
 console.log(JSON.stringify({id:block.items[0].id,production:production.status,productionReason:production.reason,productionDraft:!!prodMapping?.structuralDraft,structural:geometry.status,lockedDraft:!!mapping?.structuralDraft,direct:direct.length,ring:ring.length,contradictions:geometry.semantic?.contradictions,uncertain:geometry.semantic?.uncertain,mapped:!!mapping?.slots,hard:!!mapping?.hard,maxErrorPt:errors?Math.max(...errors):null,ms:Math.round(performance.now()-t)}));
}
