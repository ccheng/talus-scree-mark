// RRE-23f research: check existing structural gate on the proposed mean pose.
// This checks block geometry only, not complete document identity or registration.
function verifyProposedStructure(f,xy,api){
 const photo=api.gray.toGrayImage(f.photo),m=[1,0,xy[0],0,1,xy[1],0,0,1];
 const blocks=f.profile.components.map(b=>api.blockGeometry(photo,f.profile,b,m,true));
 return {verified:blocks.every(b=>b.verified),blocks:blocks.map(b=>({id:b.id,verified:b.verified,checked:b.checked,supported:b.supported,missingRows:b.missingRows,missingSlots:b.missingSlots,missingColumns:b.missingColumns,extraRows:b.extraRows}))};
}
export {verifyProposedStructure};
