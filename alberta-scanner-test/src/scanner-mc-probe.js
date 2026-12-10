import { pageTransform } from './markerless-registration.js';
import { rectifiedRegion, pageScale } from './psa-nr-discovery.js';
import { outlines, glyphs, isolatedDigitBank } from './psa-mc/raster.js';
import { discoverFeatures } from './psa-mc/structure.js';
import { mcSummary } from './scanner-diagnostics.js';

// Control experiment only: identical rectified pixels, alternative physical
// size prior, or marked-aware rings. Results do not authorize any geometry.
export async function probeScannerMc(image,corners,variant){
 const page=image.pdfPage;
 if(!page||!['native','letter-prior','marked-native'].includes(variant))throw Error('Unsupported scanner diagnostic');
 const matrix=pageTransform(page,corners),bank=await isolatedDigitBank();
 if(!matrix||!bank)throw Error('Scanner diagnostic prerequisites unavailable');
 const {pixels,width,height}=rectifiedRegion(image,matrix,{x:0,y:0,...page},pageScale);
 const basis=variant==='letter-prior'?Math.ceil(612*pageScale):Math.min(width,height),marked=variant==='marked-native';
 const pts=outlines(pixels,width,height,{scaleBasis:basis,marked}),g=glyphs(pixels,width,height,bank,{scaleBasis:basis});
 const mc={...discoverFeatures(pts,g),outlines:pts,observations:{outlines:pts.length,glyphs:g.length}};
 // Return raw structure only to the worker boundary's local caller for the
 // diagnostic projection; never write it to storage or the export.
 return {mc,scale:pageScale,basis,marked};
}
