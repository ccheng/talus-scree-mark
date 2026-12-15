// Bounded raster positions converted to page points exactly once. Glyphs are not observed rings.
import {validateAlbertaMapping} from './alberta-nr-grid.js';
export function mapSemanticGrid(grid,region,scale=3){
 if(grid?.status!=='provisional'||grid.automaticAcceptance!==false||grid.centers?.length!==40||!Number.isInteger(grid.matched)||grid.matched<24||!Number.isInteger(grid.rows)||grid.rows<8||grid.columns!==4||!Number.isFinite(grid.radius)||grid.radius<=0||!Array.isArray(grid.decimalEvidence)||grid.decimalEvidence.length!==4)return null;
 const d=grid.decimalEvidence;
 if(d[0]||d[3]||(d[1]&&d[2]&&!grid.decimalSupported))return null;
 if(!grid.headerVerified&&!(grid.decimalSupported&&d[1]&&d[2]))return null;
 const m=grid.affine;
 if(!Array.isArray(m)||m.length!==3||m.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
 const known=d[1]??d[2],at=(c,r)=>[m[0][0]+c*m[1][0]+r*m[2][0],m[0][1]+c*m[1][1]+r*m[2][1]];
 const choice=([x,y],radius,symbol,needsDecimal=false)=>({x:region.x+x/scale,y:region.y+y/scale,radius:radius/scale,symbol,observed:false,provenance:'inferred',...(needsDecimal?{needsDecimal:true}:{})});
 try{
 const slots=Array.from({length:4},(_,c)=>{const choices=Array.from({length:10},(_,r)=>choice(grid.centers[r*4+c],grid.radius,String(r)));if(c===1||c===2){const dot=d[c];choices.unshift(choice(dot?[dot.x,dot.y]:at(c,known?.r??-.9),dot?.radius??known?.radius??Math.min(...grid.pitch)*.25,'.',!dot))}return {choices}});
 validateAlbertaMapping(slots,region);return {slots,semantic:true,headerVerified:!!grid.headerVerified,matched:grid.matched,primaryMatched:grid.primaryMatched??grid.matched,consensus:grid.consensus===true,missingDecimals:slots.flatMap(s=>s.choices).filter(c=>c.needsDecimal).length};
 }catch{return null}
}
