import {env,Florence2ForConditionalGeneration,AutoProcessor,RawImage} from '@huggingface/transformers';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath='/models/';
env.useBrowserCache=false;
env.backends.onnx.wasm.wasmPaths='/runtime/';
env.backends.onnx.wasm.numThreads=1;
const id='onnx-community/Florence-2-base-ft';
let model,processor,images=new Map();
window.r7={
 async init(cases){
  const start=performance.now();
  processor=await AutoProcessor.from_pretrained(id,{local_files_only:true});
  model=await Florence2ForConditionalGeneration.from_pretrained(id,{device:'wasm',dtype:'q8',local_files_only:true});
  const loadMs=performance.now()-start;
  for(const c of cases)images.set(c.id,await RawImage.fromURL('/fixtures/'+c.file));
  return {loadMs,backend:'wasm',threads:1,hasWebGPU:!!navigator.gpu,secureContext:isSecureContext,userAgent:navigator.userAgent};
 },
 async infer(c){
  const image=images.get(c.id);
  const start=performance.now(),prompts=processor.construct_prompts(c.task);
  const inputs=await processor(image,prompts);
  const ids=await model.generate({...inputs,max_new_tokens:192,do_sample:false,num_beams:1});
  const raw=processor.batch_decode(ids,{skip_special_tokens:false})[0];
  const parsed=processor.post_process_generation(raw,c.task,image.size);
  return {raw,parsed,ms:performance.now()-start,outputTokens:ids.dims?.at(-1)??null};
 },
 async dispose(){await model?.dispose();model=null;images.clear();}
};
