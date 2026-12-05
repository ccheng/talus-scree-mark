import {env,Florence2ForConditionalGeneration,AutoModelForVision2Seq,AutoProcessor,RawImage} from '@huggingface/transformers';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/models/';env.useBrowserCache=false;
env.backends.onnx.wasm.wasmPaths='/runtime/';env.backends.onnx.wasm.numThreads=1;
let model,processor,kind,images=new Map();
const prompts={MC:'horizontal rows of multiple choice answer bubbles, one row per question',NR:'rectangular grids of numerical response answer bubbles, one grid per question'};
window.r7={
 async init(cases,mode){
  kind=mode;const start=performance.now(),id=kind==='florence'?'onnx-community/Florence-2-base-ft':'HuggingFaceTB/SmolVLM-256M-Instruct';
  processor=await AutoProcessor.from_pretrained(id,{local_files_only:true});
  const cls=kind==='florence'?Florence2ForConditionalGeneration:AutoModelForVision2Seq;
  model=await cls.from_pretrained(id,{device:'wasm',dtype:'q8',local_files_only:true});
  const loadMs=performance.now()-start;
  for(const c of cases)images.set(c.id,await RawImage.fromURL('/fixtures/'+c.file));
  return {kind,loadMs,backend:'wasm',threads:1,userAgent:navigator.userAgent};
 },
 async infer(c){
  const image=images.get(c.id),start=performance.now();
  const query='Look at the blank form crop. Which structure is present? A: a horizontal row of answer circles. B: a rectangular grid of answer circles. C: neither. Reply with only A, B, or C.';
  const messages=[{role:'user',content:[{type:'image'},{type:'text',text:query}]}];
  const prompt=processor.apply_chat_template(messages,{add_generation_prompt:true});
  const inputs=await processor(prompt,[image]);
  const ids=await model.generate({...inputs,max_new_tokens:8,do_sample:false,num_beams:1});
  const generated=ids.slice(null,[inputs.input_ids.dims.at(-1),null]);
  const text=processor.batch_decode(generated,{skip_special_tokens:true})[0];
  const match=text.trim().match(/^([ABC])(?:[.\s]*)$/i);
  const predicted=match?({A:'MC',B:'NR',C:'NONE'})[match[1].toUpperCase()]:'ABSTAIN';
  return {text,predicted,ms:performance.now()-start};
 },
 async dispose(){await model?.dispose();model=null;images.clear();}
};
