function validNR(s,allowLeadingZeros=false){
 return s==="    "||(allowLeadingZeros?/^[0-9]+(?:\.[0-9]+)? *$/:/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)? *$/).test(s);
}
export {validNR};
