import {proposeHandwritingBoxes} from '../v73/src/cpas-recognition/handwriting-boxes.js';
import {validatedWritingBoxes} from '../v73/src/completed-handwriting.js';
export function tracedWritingBoxes(gray,profile,registration,options,trace){
 const found=proposeHandwritingBoxes(gray,profile,registration,options),result={};
 for(const item of found.items){
  trace[item.id]={status:item.status,reason:item.reason,proposed:item.boxes};
  if(item.status!=='proposed')continue;
  const group=Object.fromEntries(item.boxes.map(({id,x,y,width,height})=>[id,{x:x+.35,y:y+.35,width:width-.7,height:height-.7}]));
  try{validatedWritingBoxes({...result,...group},profile.page,profile.components);Object.assign(result,group);trace[item.id].validation='accepted';}
  catch{trace[item.id].validation='rejected';}
 }
 return Object.keys(result).length?result:undefined;
}
