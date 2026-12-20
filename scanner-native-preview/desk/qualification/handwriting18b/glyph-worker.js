import {loadTiny,readTinyGlyphBatch} from '../v73/src/ocr/tiny-engine.js'
import {releaseId} from '../v73/precache.generated.js'
let loading
self.onmessage=async({data})=>{
 let stage='release'
 try{
  if(data?.releaseId!==releaseId)throw Error('release mismatch')
  stage='model initialization'
  await (loading??=loadTiny({scanner:true,releaseId,recognitionOnly:true}))
  stage='canvas/inference'
  self.postMessage({reads:await readTinyGlyphBatch(data.crops)})
 }catch(e){self.postMessage({error:stage+' ('+(e instanceof Error?e.name:'error')+')'})}
}
