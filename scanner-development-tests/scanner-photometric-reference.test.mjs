import test from 'node:test';
import assert from 'node:assert/strict';
import {percentile85,rankPatches,chooseBlankWitness,selectReferencePatch} from '../alberta-scanner-test/src/scanner-photometric-reference.js';
const quality=score=>({score,quality:{usable:true,outlineSupport:1,contrast:180}});
const c=(score,pixels)=>({quality:quality(score),pixels:Uint8Array.from(pixels)});
test('linear p85 reproduces interpolation and rank controls',()=>{assert.equal(percentile85([0,50,100,150,200]),170);const r=rankPatches([[0,100],[100,80],[200,60]]);assert.equal(r.brightest[0],200);assert.equal(r['second-brightest'][0],100);assert.equal(r.p85[0],170);});
test('two actual low-ink witnesses are required; filled-only MC site rejected',()=>{const x=[c(.04,[245,240]),c(.05,[243,240]),c(.8,[20,30])];assert.ok(chooseBlankWitness(x,'mc',[0,1]));assert.equal(chooseBlankWitness([c(.04,[245,240]),c(.8,[20,30]),c(.81,[20,30])],'mc',[0,1]),null);});
test('NR preserves whole printed digit despite brighter pixel composite',()=>{const x=[c(.45,[20,245]),c(.46,[25,240]),c(.8,[0,40])],w=chooseBlankWitness(x,'nr',[0,1]);assert.ok(w);assert.equal(selectReferencePatch('nr',quality(.7),{'whole-witness':w,brightest:c(.1,[240,245])},w),'whole-witness');});
test('MC rejects erasure and degraded outlines',()=>{const w=c(.08,[240,240]),bad=c(.01,[255,255]);bad.quality.quality.outlineSupport=.2;assert.equal(selectReferencePatch('mc',quality(.4),{brightest:bad,'whole-witness':w},w),'whole-witness');});
