// Shared V73 model-shell initialization; no assessment data.
export async function models(){
 if(!navigator.serviceWorker)throw Error("Use a secure browser with service workers enabled.")
 let sw=await navigator.serviceWorker.register('../v73/sw.js',{type:'module'}),worker=sw.installing||sw.waiting||sw.active
 if(worker.state==='redundant')throw Error('Model installation failed');if(worker.state!=='activated')await new Promise((ok,no)=>{worker.onstatechange=()=>{if(worker.state==='activated')ok();if(worker.state==='redundant')no(Error('V73 model installation failed'))}})
}
