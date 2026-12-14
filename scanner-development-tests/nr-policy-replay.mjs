// Development-only policy comparison. Inputs must be frozen before key access.
// A space represents an observed blank, never an unknown character.
const complete=value=>typeof value==='string'&&value.length===4&&/^[0-9]+(?:\.[0-9]+)? *$/.test(value);
export function replayNr(bubble,writing,key,{numeric=false}={}){
 if(!complete(key))throw Error('Expected a four-slot key');
 const same=value=>numeric?Number(value)===Number(key):value===key;
 const results=[bubble,writing].map(r=>r?.reliable===true&&complete(r.text)?
   same(r.text)?'credit':'deny':'review');
 return results.includes('credit')?'credit':results.includes('review')?'review':'deny';
}
