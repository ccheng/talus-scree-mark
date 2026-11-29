import {test} from 'node:test';
import {makeFixture,fonts} from './fixtures/cr2-semantic-fixtures.mjs';
import {enrollSemanticReferences} from '../app/src/semantic-registration.js';
import {enrollPrintedLandmarks} from '../app/src/printed-landmarks.js';
import {createMarkerlessProfile} from '../app/src/profile-authoring.js';
import {registerMarkerless} from '../app/src/markerless-registration.js';
export function runAutomatic({makeFixture,fonts,enrollSemanticReferences,enrollPrintedLandmarks,createMarkerlessProfile,registerMarkerless}){
 const rows=[];
 const padded=(q)=>{const im=q.image(),pad=40,width=im.width+pad*2,height=im.height+pad*2,pixels=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=52;pixels[i*4+3]=255;}for(let y=0;y<im.height;y++)pixels.set(im.pixels.subarray(y*im.width*4,(y+1)*im.width*4),((y+pad)*width+pad)*4);return {width,height,pixels}};
 for(let font=0;font<fonts.length;font++){
 const b=makeFixture(fonts[font],{landmarks:true}),profile=createMarkerlessProfile({id:"p",revision:1,name:"Synthetic",page:b.page,components:b.components,semanticReferences:enrollSemanticReferences(b.gray,b.matrix,b.components),printedLandmarks:enrollPrintedLandmarks(b.gray,b.matrix,b.page,b.components)});
 for(const [shift,mode] of [[0,"filled"],[3,"filled"],[3,"swapped"]]){const q=makeFixture(fonts[font],{mode,shift,landmarks:true}),image=padded(q),start=Date.now(),x=registerMarkerless(image,profile,{batch:{profileId:"p",revision:1}});const row={font,shift,mode,status:x.status,path:x.cornerPath??null,reason:x.reasons[0]??null,identity:x.diagnostics?.semanticIdentity?.status??null,ms:Date.now()-start};rows.push(row);if(mode==="swapped"?x.status!=="retake":x.status!=="registered"||shift===3&&row.path!=="printed-feature-fit")throw Error(JSON.stringify(row));}
 }
 return rows;
}
test('CR2 automatic orientation recovery on authored raster fixtures',()=>runAutomatic({makeFixture,fonts,enrollSemanticReferences,enrollPrintedLandmarks,createMarkerlessProfile,registerMarkerless}));
