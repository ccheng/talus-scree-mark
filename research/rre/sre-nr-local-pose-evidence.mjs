// RRE-23b: preserve split-slot ring-only pose search surfaces and weak-ring measurements.
function instrumentLocalPose(src){
 const change=(a,b)=>{if(src.split(a).length!==2)throw Error("local pose contract drift "+a);src=src.replace(a,b)};
 change("function refineSlot(gray,registration,choices){","function refineSlot(gray,registration,choices,trace=()=>{}){");
 change("if(!Number.isFinite(resolution)||resolution<3.5)","trace({kind:'resolution',resolution,radius:r});if(!Number.isFinite(resolution)||resolution<3.5)");
 change("function fit(g){let best=null;","function fit(g,group){let best=null;");
 change("s=score(g,u,v);if(s&&","s=score(g,u,v);trace({kind:'candidate',group,u,v,value:s?.value??null,support:s?.support??null});if(s&&");
 change("const fits=groups.map(fit);","const fits=groups.map(fit);");
 // groups.map already passes the index; no semantic change.
 change("const diagnostics={fits,proposed:[u*r,v*r],validation:s};","const diagnostics={fits,proposed:[u*r,v*r],validation:s};trace({kind:'validation',...diagnostics,disagreement:Math.hypot(f.u-g.u,f.v-g.v)});");
 return src;
}
function instrumentObservability(src){
 const change=(a,b)=>{if(src.split(a).length!==2)throw Error("observability contract drift "+a);src=src.replace(a,b)};
 change("function inspectRing(sample, rotated = false) {","function inspectRing(sample, rotated = false, trace=()=>{}) {");
 change("const origin = score(0, 0);","const origin = score(0, 0);trace({kind:'origin',value:Number.isFinite(origin)?origin:null});");
 change("const value = score(u, v);","const value = score(u, v);trace({kind:'candidate',u,v,value:Number.isFinite(value)?value:null});");
 change("function observeSlot(gray, registration, choices) {","function observeSlot(gray, registration, choices, trace=()=>{}) {");
 change("const correction = refineSlot(gray, registration, choices);","const correction = refineSlot(gray, registration, choices,t=>trace({provider:'pose',...t}));");
 change("    }),\n  }));","    },false,t=>trace({provider:'ring',symbol:bubble.symbol,...t})),\n  }));");
 return src;
}
function runLocalControls(fixture,gray,old,shadow){
 const cases=[{family:97,condition:'ordinary',truth:[0,0]},{family:98,condition:'ordinary',truth:[.5,-.4]},{family:99,condition:'ordinary',truth:[1.5,-1.1]},{family:100,condition:'shadow',truth:[2.5,1.2]},{family:101,condition:'lowContrast',truth:[1.2,.8]},{family:102,condition:'combined',truth:[4.5,-3.8]}],result=[];
 for(const c of cases){
 const f=fixture(159131+c.family*7919,c.family,c.condition,c.truth),photo=gray.toGrayImage(f.photo),reg={status:'registered',pageToSource:[1,0,0,0,1,0,0,0,1]},slots=f.profile.components.filter(b=>b.kind==='nr').flatMap(b=>b.items.flatMap(i=>i.slots)),rows=[];
 for(const slot of slots){const trace=[],a=old(photo,reg,slot.choices),b=shadow(photo,reg,slot.choices,t=>trace.push(t));if(JSON.stringify(a)!==JSON.stringify(b))throw Error('observability parity '+c.family+'/'+slot.id);
 const candidates=trace.filter(t=>t.provider==='pose'&&t.kind==='candidate'),rings=trace.filter(t=>t.provider==='ring'&&t.kind==='origin'),validation=trace.find(t=>t.provider==='pose'&&t.kind==='validation'),proposed=validation?.proposed??null;
 rows.push({id:slot.id,state:a.state,status:a.correction?.status,supported:a.supported,total:a.total,poseCandidates:candidates.length,finiteCandidates:candidates.filter(t=>t.value!==null).length,ringOrigins:rings.map(t=>({symbol:t.symbol,value:t.value})),ringCandidates:trace.filter(t=>t.provider==='ring'&&t.kind==='candidate').length,validation:validation??null,proposedError:proposed?Math.hypot(proposed[0]-c.truth[0],proposed[1]-c.truth[1]):null});}
 result.push({case:c,rows});
 }return result;
}
export {instrumentLocalPose,instrumentObservability,runLocalControls};
