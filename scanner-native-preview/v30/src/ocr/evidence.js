// Shared authoring-only evidence gate. No mutation, no OCR-induced unlocking.
import {mappingContract,associate,locked} from '../r8/association.js';
import {labelFor} from '../mirage/advice.js';
export function gateLabel(token,group,groups,native,locks){
 if(!token||!group?.points?.length)return {status:'no-label'};
 if(locked(group,locks))return {status:'printed-review'};
 if(!mappingContract(group))return {status:'geometry-review'};
 const kind=group.kind===1?'mc':'nr';
 if(labelFor([token],group.bounds,kind)!==token)return {status:'unassociated'};
 if(groups.filter(g=>g.kind===group.kind&&labelFor([token],g.bounds,kind)===token).length!==1)return {status:'ambiguous-location'};
 const peers=native.filter(g=>mappingContract(g)&&associate(group,g,false)&&g.symbols.join('')===group.symbols.join(''));
 if(peers.length!==1)return {status:'native-review'};
 if(group.kind===2&&(peers[0].frames?.length!==4||peers[0].frames.some(f=>!f)))return {status:'writing-box-review'};
 return {status:'measured-label',token};
}
export function agreementLabel(a,b){
 return a&&b&&a.key===b.key? a:null;
}
