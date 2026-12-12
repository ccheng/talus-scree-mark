// R5 whole-ring HOG: 32x32 window, 16x16 blocks, 8x8 cells/stride, unsigned 9 bins.
export function hogRing(image){
 if(image.length!==1024)throw Error('Expected 32x32 grayscale glyph');
 const bins=new Uint8Array(1024), frac=new Float64Array(1024),mag=new Float64Array(1024),sig=4;
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=y*32+x,px=x===0?1:x-1,nx=x===31?30:x+1,py=y===0?1:y-1,ny=y===31?30:y+1;
  const dx=image[y*32+nx]-image[y*32+px],dy=image[ny*32+x]-image[py*32+x];let a=Math.atan2(dy,dx)*9/Math.PI-.5;if(a<0)a+=18;let b=Math.floor(a);bins[i]=((b%9)+9)%9;frac[i]=a-b;mag[i]=Math.hypot(dx,dy);
 }
 const out=[];
 for(let bx=0;bx<=16;bx+=8)for(let by=0;by<=16;by+=8){
  const h=new Float64Array(36);
  for(let x=0;x<16;x++)for(let y=0;y<16;y++){
   const i=(by+y)*32+bx+x,b=bins[i],b2=(b+1)%9,f=frac[i],w=mag[i]*Math.exp(-((x-8)**2+(y-8)**2)/(2*sig*sig));const cx=(x+.5)/8-.5,cy=(y+.5)/8-.5,ix=Math.floor(cx),iy=Math.floor(cy),fx=cx-ix,fy=cy-iy;
   for(let ax=0;ax<2;ax++)for(let ay=0;ay<2;ay++){let u=ix+ax,v=iy+ay;if(u<0||u>1||v<0||v>1)continue;let weight=w*(ax?fx:1-fx)*(ay?fy:1-fy),j=(u*2+v)*9;h[j+b]+=weight*(1-f);h[j+b2]+=weight*f;}
  }
  let scale=1/(Math.sqrt(h.reduce((s,z)=>s+z*z,0))+3.6);for(let j=0;j<36;j++)h[j]=Math.min(.2,h[j]*scale);scale=1/(Math.sqrt(h.reduce((s,z)=>s+z*z,0))+.001);for(let j=0;j<36;j++)out.push(h[j]*scale);
 }
 return out;
}

export function classifyRing(pixels,model){
 const f=hogRing(pixels);
 if(model.version!==1||model.labels.length!==37||model.weights.length!==37||model.bias.length!==37||!Number.isFinite(model.threshold)||model.weights.some(w=>w.length!==f.length))throw Error('Invalid R5 model');
 const scores=model.weights.map((w,i)=>w.reduce((s,z,j)=>s+z*f[j],model.bias[i]));
 if(scores.some(x=>!Number.isFinite(x)))throw Error('Invalid R5 scores');
 const order=scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]||b-a),raw=model.labels[order[0]],margin=scores[order[0]]-scores[order[1]];
 return {raw,label:margin>=model.threshold?raw:null,margin,scores};
}
