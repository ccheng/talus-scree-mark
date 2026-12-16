// Evaluation only. No UI or application imports this proposed decision rule.
import {provisional} from '../../alberta-scanner-test/src/scanner-collective-batch.js';
export function route({keyReady,layoutReady,batchConfirmed,registered,version,peerPrint,pageConfirmed}){
 if(keyReady!==true)return 'check-key';
 if(layoutReady!==true)return 'check-mapping';
 if(registered!==true)return 'check-registration';
 if(version==='conflict')return 'separate-form';
 if(!['match','indistinguishable','unreadable'].includes(version))return 'check-version';
 if(batchConfirmed!==true)return 'confirm-stack';
 if(!['consistent','inconclusive','conflict'].includes(peerPrint))return 'check-print';
 if((peerPrint==='conflict'||version==='unreadable')&&pageConfirmed!==true)return 'inspect-page';
 return 'provisional';
}
export function simulate(template,key,reading,evidence){
 const action=route(evidence);
 if(!reading||evidence.registered!==true)return {action:reading?action:'no-measurement',grade:null};
 if(evidence.keyReady!==true||evidence.layoutReady!==true)return {action,grade:null};
 return {action,grade:provisional(template,key,reading,action==='provisional')};
}
