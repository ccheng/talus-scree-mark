// Matched training-count control; deliberately duplicate the same mean-pose observation.
function duplicateMeanControl(train,cal,dev,test,fit,fusion,evaluate){
 const centers=dev.filter(r=>r.pose==="mean"),extended=[...train,...centers.flatMap(r=>[r,r])];
 return {training:extended.length,distinctAdditionalGroups:centers.length,result:evaluate(test,fusion(extended,cal,test,fit).predictions)};
}
export {duplicateMeanControl};
