import { pageTransform } from './markerless-registration.js';
import { rectifiedRegion, pageScale } from './psa-nr-discovery.js';
import { outlines, glyphs, isolatedDigitBank } from './psa-mc/raster.js';
import { discoverFeatures } from './psa-mc/structure.js';

// Control experiment only: identical rectified pixels, alternative physical
// size prior, or marked-aware rings. Results do not authorize any geometry.
export async function probeScannerMc(image,corners,variant){
 const page=image.pdfPage;
 if(!page||!['native','letter-prior','marked-native'].includes(variant))throw Error('Unsupported scanner diagnostic');
 const matrix=pageTransform(page,corners),bank=await isolatedDigitBank();
 if(!matrix||!bank)throw Error('Scanner diagnostic prerequisites unavailable');
 const {pixels,width,height}=rectifiedRegion(image,matrix,{x:0,y:0,...page},pageScale);
 const basis=variant==='letter-prior'?Math.ceil(612*pageScale):Math.min(width,height),marked=variant==='marked-native';
 try{
 const pts=outlines(pixels,width,height,{scaleBasis:basis,marked}),g=glyphs(pixels,width,height,bank,{scaleBasis:basis});
 const mc={...discoverFeatures(pts,g),outlines:pts,observations:{outlines:pts.length,glyphs:g.length}};
 // Return raw structure only to the worker boundary's local caller for the
 // diagnostic projection; never write it to storage or the export.
 return {mc,scale:pageScale,basis,marked};
 }catch(error){
  if(!marked||page.height<=page.width||!['Glyph limit','Observation limit','ellipse-limit','raw-ellipse-limit'].includes(error.message))throw error;
  const mc=bandProbe(pixels,width,height,basis,bank);
  return {mc,scale:pageScale,basis,marked,bands:4};
 }
}

// Each band owns a disjoint interval. Overlap provides context for chains
// and glyphs. No band may be silently skipped on overflow.
export function bandProbe(pixels,width,height,basis,bank){
 const rows=[],headers=[],rings=[];
 let count=0;
 for(let i=0;i<4;i++){
  const start=Math.floor(i*height/4),end=Math.floor((i+1)*height/4);
  const top=Math.max(0,start-96),bottom=Math.min(height,end+96);
  const band=pixels.subarray(top*width,bottom*width),h=bottom-top;
  const pts=outlines(band,width,h,{scaleBasis:basis,marked:true});
  const g=glyphs(band,width,h,bank,{scaleBasis:basis});
  const found=discoverFeatures(pts,g);
  const owns=y=>y+top>=start&&y+top<end;
  const shift=([x,y,...rest])=>[x,y+top,...rest];
  count+=g.filter(q=>owns(q[1])).length;
  rings.push(...pts.filter(p=>owns(p[1])).map(shift));
  for(const r of found.rows)if(owns(r.points[0][1]))rows.push({...r,points:r.points.map(shift)});
  for(const h of found.headers??[])if(owns(h.centers[0][1]))headers.push({...h,centers:h.centers.map(shift)});
 }
 return {rows,headers,outlines:rings,observations:{outlines:rings.length,glyphs:count}};
}
