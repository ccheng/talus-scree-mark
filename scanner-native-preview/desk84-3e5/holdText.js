export function explain(message=''){
 if(/^Incomplete numerical panel/.test(message))return 'The detector started a numerical grid but could not link all ten rows of four circles. This can happen even when every printed row is visible.'
 if(/^Different region count/.test(message))return 'The detector grouped the circles into a different number of blocks than the saved key layout. A missed or split block can cause this.'
 return message
}
