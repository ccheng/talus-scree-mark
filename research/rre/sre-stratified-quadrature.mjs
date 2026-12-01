function stratifiedGrid(candidates,p,k){
 const cells=[candidates.map((c,i)=>({c,i,w:p[i]})).filter(x=>x.w>0)];
 const stats=a=>{const w=a.reduce((s,x)=>s+x.w,0),xy=[a.reduce((s,x)=>s+x.w*x.c.dx,0)/w,a.reduce((s,x)=>s+x.w*x.c.dy,0)/w],v=["dx","dy"].map((d,j)=>a.reduce((s,x)=>s+x.w*(x.c[d]-xy[j])**2,0));return {w,xy,v}};
 while(cells.length<k){const s=cells.map(stats);let best=-1,score=-1;for(let i=0;i<s.length;i++)if(cells[i].length>1&&Math.max(...s[i].v)>score){best=i;score=Math.max(...s[i].v)}if(best<0||score<=0)break;const axis=s[best].v[0]>=s[best].v[1]?"dx":"dy",a=cells[best].slice().sort((x,y)=>x.c[axis]-y.c[axis]);let cut=1,cum=a[0].w;while(cut<a.length-1&&cum<s[best].w/2){cum+=a[cut].w;cut++}cells.splice(best,1,a.slice(0,cut),a.slice(cut))}
 const nodes=cells.map(a=>{const s=stats(a);return {xy:s.xy,weight:s.w}});return {nodes,rmse:Math.sqrt(cells.reduce((s,a)=>s+stats(a).v.reduce((x,y)=>x+y,0),0))};
}
export {stratifiedGrid};
