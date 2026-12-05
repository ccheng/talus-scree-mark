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
  const image=images.get(c.id),start=performance.now(),regions=[],raw=[];
  if(kind==='florence'){
   for(const [type,phrase] of Object.entries(prompts)){
    const task='<CAPTION_TO_PHRASE_GROUNDING>',prompt=processor.construct_prompts(task+phrase);
    const input=await processor(image,prompt),ids=await model.generate({...input,max_new_tokens:192,do_sample:false,num_beams:1});
    const text=processor.batch_decode(ids,{skip_special_tokens:false})[0],parsed=processor.post_process_generation(text,task,image.size);
    const p=parsed[task];raw.push({type,phrase,text,parsed,tokens:ids.dims?.at(-1)});
    for(const box of p?.bboxes??[])regions.push({kind:type,box});
   }
   const task='<REGION_PROPOSAL>',prompt=processor.construct_prompts(task),input=await processor(image,prompt);
   const ids=await model.generate({...input,max_new_tokens:192,do_sample:false,num_beams:1}),text=processor.batch_decode(ids,{skip_special_tokens:false})[0],parsed=processor.post_process_generation(text,task,image.size);
   raw.push({type:'untyped',text,parsed,tokens:ids.dims?.at(-1)});
   for(const box of parsed[task]?.bboxes??[])regions.push({kind:'untyped',box});
  }else{
   const query='Find the response groups in this blank form. MC means a horizontal row of answer circles; NR means a rectangular grid of answer circles for one number. Ignore printed letters and digits, titles, writing boxes, and isolated circles. Return only a JSON array of ["MC" or "NR",x1,y1,x2,y2] for each separate question group. Coordinates are integers 0 to 1000 relative to the image width and height. If none, return []. Do not guess.';
   const messages=[{role:'user',content:[{type:'image'},{type:'text',text:query}]}];
   const prompt=processor.apply_chat_template(messages,{add_generation_prompt:true});
   const inputs=await processor(prompt,[image]);const ids=await model.generate({...inputs,max_new_tokens:256,do_sample:false,num_beams:1});
   const generated=ids.slice(null,[inputs.input_ids.dims.at(-1),null]);
   const text=processor.batch_decode(generated,{skip_special_tokens:true})[0];let parsed=null;
   try{parsed=JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{}
   raw.push({text,parsed,tokens:generated.dims?.at(-1)});
   if(Array.isArray(parsed))for(const r of parsed)if(Array.isArray(r)&&r.length===5&&['MC','NR'].includes(r[0])&&r.slice(1).every(x=>Number.isFinite(x)&&x>=0&&x<=1000)&&r[1]<r[3]&&r[2]<r[4])regions.push({kind:r[0],box:[r[1]*image.width/1000,r[2]*image.height/1000,r[3]*image.width/1000,r[4]*image.height/1000]});
  }
  return {raw,regions,ms:performance.now()-start};
 },
 async dispose(){await model?.dispose();model=null;images.clear();}
};
