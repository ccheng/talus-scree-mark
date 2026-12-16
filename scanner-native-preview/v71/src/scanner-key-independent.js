import {fitGuidedKeyPose,recoverGuidedKeyMC} from './scanner-key-guided.js';
import {findLocalRing} from './scanner-targeted-ring.js';
import {toGrayImage,grayAt} from './omr-image.js';
import {project} from './projective.js';
import {keyMcEvidence} from './scanner-key-probe.js';
import { pageTransform } from './markerless-registration.js';
import { glyphs, isolatedDigitBank, outlines } from './psa-mc/raster.js';
import { discoverFeatures } from './psa-mc/structure.js';
import { pageScale, rectifiedRegion, pagePsaProposals } from './psa-nr-discovery.js';
import { matchNumberedMc } from './scanner-grid-fit.js';

// Development diagnostic: extract key-native MC rows from their own printed
// question numbers and ring observations. No global student-to-key transform.
// OCR number suggestions are not sufficient authority to import a key.
export async function inspectIndependentScannerKeyMC(image, studentProfile, corners, nr, readers=[]) {
 if(!studentProfile.components.some(b=>b.kind==='mc'))return {status:'not-required',blocks:[]};
 const page=image.pdfPage;
 if(!page)return {status:'unresolved',reason:'key-native-page-missing'};
 const matrix=pageTransform(page,corners);
 if(!matrix)return {status:'unresolved',reason:'invalid-key-page-transform'};
 const bank=await isolatedDigitBank();
 if(!bank)return {status:'unresolved',reason:'key-number-model-unavailable'};
 const {pixels,width,height}=rectifiedRegion(image,matrix,{x:0,y:0,...page},pageScale);
 const rings=outlines(pixels,width,height,{marked:true,minRadius:1.2*pageScale,maxRadius:11*pageScale});
 if(rings.length>900)return {status:'unresolved',reason:'key-observation-limit'};
 const g=glyphs(pixels,width,height,bank);
 const {rows}=discoverFeatures(rings,g);
 const observed=rows.filter(r=>Number.isSafeInteger(r.number)&&!r.arbitration&&r.source!=='choice-count-conflict'&&r.source!=='sequence-conflict').map(row=>({
  number:row.number,
  points:row.points.map(([x,y],i)=>{
   const ring=row.observed[i]?rings.find(p=>Math.hypot(p[0]-x,p[1]-y)<.02):null;
   return {x:x/pageScale,y:y/pageScale,radius:ring?ring[2]/pageScale:null,observed:Boolean(ring)};
  }),
 }));
 const diagnostics=keyMcEvidence(studentProfile,observed,rings,g.length,rows);
 const gray=toGrayImage(image);
 const sample=(x,y)=>{const p=project(matrix,x,y);return p?grayAt(gray,p.x,p.y):NaN;};
 const guided=recoverGuidedKeyMC({profile:studentProfile,rows:observed,rings:rings.map(([x,y,radius])=>({x:x/pageScale,y:y/pageScale,radius:radius/pageScale})),nr,page,readers,searchRing:(p,r)=>findLocalRing(sample,p,r)});
 if(page.height>page.width&&guided.stats?.heldSites){
  const pose=fitGuidedKeyPose(studentProfile,observed,nr);
  if(pose.status==='fit')guided.keyPose=pose.matrix;
 }
 diagnostics.guided={status:guided.status,reason:guided.reason,...guided.stats};
 // A fitted global pose is a hypothesis; every accepted site is measured.
 // Retain the older independent route only when no qualified pose exists.
 if(guided.status==='review'||guided.stats?.heldSites>0)return {...guided,diagnostics};
 return {...matchNumberedMc(studentProfile.components,observed,page),diagnostics};
}

import { nrDocumentLabel } from './document-semantics.js';
import { matchNumberedNr } from './scanner-nr-key-fit.js';

export function inspectIndependentScannerKeyNR(native, studentProfile, page, tokens=[]) {
 if(!studentProfile.components.some(b=>b.kind==='nr'))return {status:'not-required',blocks:[]};
 if(!native||native.status!=='ok'||native.incomplete)return {status:'unresolved',reason:'key-nr-discovery-incomplete'};
 const candidates=pagePsaProposals(native,page);
 if(candidates.some(c=>c.invalidBounds||c.incomplete))return {status:'unresolved',reason:'incomplete-key-nr-grid',diagnostics:{proposals:candidates.length,incomplete:candidates.filter(c=>c.invalidBounds||c.incomplete).length}};
 const grids=candidates.filter(c=>c.block).map(c=>({number:nrDocumentLabel(tokens,c.block.bounds),completeOutlines:!c.incomplete&&c.block.items[0].slots.every(s=>s.choices.every(q=>q.provenance==='observed')),structureSupported:c.usable,slots:c.block.items[0].slots}));
 return {...matchNumberedNr(studentProfile.components,grids,page),diagnostics:{expected:studentProfile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items).length,proposals:candidates.length,complete:grids.filter(g=>g.completeOutlines).length,numbered:grids.filter(g=>Number.isSafeInteger(g.number)).length,structureSupported:grids.filter(g=>g.structureSupported).length}};
}
