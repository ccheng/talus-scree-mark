function stressQuadrature(quadrature,marginalize){
 const grid=Array.from({length:169},(_,i)=>({dx:(i%13-6)/2,dy:(Math.floor(i/13)-6)/2})),norm=a=>{const s=a.reduce((x,y)=>x+y,0);return a.map(x=>x/s)},g=(c,x,y,s)=>Math.exp(-((c.dx-x)**2+(c.dy-y)**2)/(2*s*s)),sig=x=>1/(1+Math.exp(-x)),tv=(a,b)=>a.reduce((s,x,i)=>s+Math.abs(x-b[i]),0)/2;
 const cases={narrow:c=>g(c,.3,-.2,.35),broad:c=>g(c,.3,-.2,1.2),bimodal:c=>g(c,-2,0,.3)+g(c,2,0,.3),missing:c=>1,contradictory:c=>.7*g(c,-1.5,1,.45)+.3*g(c,1.5,-1,.45)};
 const responses={smooth:c=>{const a=sig(2-Math.hypot(c.dx,c.dy));return [a,1-a]},sharp:c=>{const a=sig(12*(c.dx-.2));return [a,1-a]},twoPeaks:c=>{const a=sig(10*(Math.abs(c.dx)-1));return [a,1-a]}};
 const result={};for(const [name,f] of Object.entries(cases)){const p=norm(grid.map(f));result[name]={};for(const [rn,rf] of Object.entries(responses)){const exact=marginalize(grid.map(rf),p);result[name][rn]={exact,approximations:{}};for(const k of [1,3,5,9,17,33]){const q=quadrature(grid,p,k),a=marginalize(q.nodes.map(n=>rf({dx:n.xy[0],dy:n.xy[1]})),q.nodes.map(n=>n.weight));result[name][rn].approximations[k]={tv:tv(a,exact),rmse:q.rmse,nodes:q.nodes.length}}}}return result;
}
export {stressQuadrature};
