// Local structural OCR for blank authoring and scanner discovery.
import {loadTiny,readTiny} from './tiny-engine.js';
let loading;
self.onmessage=async({data})=>{
 try{const loaded=await (loading??=loadTiny({scanner:data.scanner===true,releaseId:data.releaseId})),t=performance.now(),raw=await readTiny(data);
 // Free-form OCR never leaves the worker. Only allowlisted structural text.
 const text=raw.filter(t=>data.scanner&&/^\s*(?:multiple|choice|numerical|numeric|response|written|computed|results|[A-E])\s*$/i.test(t.string??'')||data.ita&&/^\s*[0-9A-E]\s*$/i.test(t.string??'')||/^\s*(?:(?:NR|Response|Numeric)\s*)?[1-9][0-9]{0,2}[.)]?\s*$/i.test(t.string??'')||/^\s*(?:multiple\s*choice|numerical\s*response|numeric\s*response|written\s*response|computed\s*results|ABCD[E]?)\s*$/i.test(t.string??'')).map(t=>({string:t.string,bbox:t.bbox,score:t.score}));
 self.postMessage({text,ms:performance.now()-t,loadMs:loaded.ms,heapBytes:null});
 }catch(e){self.postMessage({error:'Local Tiny OCR unavailable',diagnostic:String(e?.message??e).slice(0,200)})}
};
