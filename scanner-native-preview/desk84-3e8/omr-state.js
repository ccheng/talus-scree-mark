// Authoritative group outcome. Format and grading are deliberately separate.
export const OMR=Object.freeze({MARKED:'MARKED',BLANK:'BLANK',UNCERTAIN:'UNCERTAIN',MULTIPLE:'MULTIPLE',UNAVAILABLE:'UNAVAILABLE'})
// Legacy saved/read-only observations lack a state. Translate at the boundary;
// a failure reason takes precedence over any provisional candidate value.
export function omrState(s={}){
 if(Object.values(OMR).includes(s.state))return s.state
 if(s.reason==='multiple')return OMR.MULTIPLE
 if(s.unreadable||s.reason==='missing'||s.veto==='unverified sample')return OMR.UNAVAILABLE
 if(s.reason)return OMR.UNCERTAIN
 if(s.value===' ')return OMR.BLANK
 if(typeof s.value==='string'&&s.value.length===1)return OMR.MARKED
 return OMR.UNCERTAIN
}
export const resolved=s=>s===OMR.MARKED||s===OMR.BLANK
export const withOMRState=s=>({...s,state:omrState(s)})
