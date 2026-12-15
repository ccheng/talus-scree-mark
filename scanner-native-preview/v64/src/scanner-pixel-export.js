// Rebuild from a white raster. No original page or PDF reaches the encoder.
export function sampleSites(items,projected=false){
 return (items??[]).flatMap(i=>(i.kind==='mc'?[i]:i.kind==='nr'?i.slots??[]:[]).flatMap(g=>(g.choices??[]).flatMap(c=>{
  const e=c.evidence;
  return e?.source?[{kind:i.kind,x:e.source.x,y:e.source.y,radius:e.sourceRadius,projected}]:[];
 })));
}
export function maskSites({width,height,pixels},sites){
 const data=new Uint8ClampedArray(width*height*4).fill(255),src=pixels.data??pixels;
 const counts={mc:0,nr:0,projected:0,invalid:0};
 if(src.length!==data.length)throw Error('Invalid page raster');
 for(const {x,y,radius,kind,projected} of sites){
  if(!['mc','nr','candidate'].includes(kind)||![x,y,radius].every(Number.isFinite)||radius<1||radius>Math.min(width,height)*.035||
   x<0||y<0||x>=width||y>=height){counts.invalid++;continue;}
  counts[kind]=(counts[kind]??0)+1;
  if(projected)counts.projected++;
  const r=radius*1.2;
  for(let j=Math.max(0,Math.floor(y-r));j<Math.min(height,y+r);j++){
   for(let i=Math.max(0,Math.floor(x-r));i<Math.min(width,x+r);i++){
    if((i+.5-x)**2+(j+.5-y)**2>r*r)continue;
    const k=(j*width+i)*4;
    data[k]=src[k];data[k+1]=src[k+1];data[k+2]=src[k+2];
   }
  }
 }
 return {data,counts};
}
const encode=s=>new TextEncoder().encode(s);
export function auditPdf(pages){
 const parts=[],offsets=[0],ids=[];
 let length=0;
 function add(s){const v=typeof s==='string'?encode(s):s;parts.push(v);length+=v.size??v.length;}
 function object(id,...body){offsets[id]=length;add(id+' 0 obj\n');body.forEach(add);add('\nendobj\n');}
 add('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(3,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
 pages.forEach(({width,height,label,jpeg},i)=>{
  const id=4+i*3,w=612,h=792,scale=Math.min((w-36)/width,(h-60)/height);
  const a=width*scale,b=height*scale;
  ids.push(id+' 0 R');
  const title=label.replace(/[^A-Za-z0-9 /.,:;-]/g,' ');
  const content='BT /F 10 Tf 18 767 Td ('+title+') Tj ET\nq '+a+' 0 0 '+b+' '+(w-a)/2+' '+(18+(h-60-b)/2)+' cm /Pic Do Q\n';
  object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F 3 0 R >> /XObject << /Pic '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
  object(id+1,'<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size+' >>\nstream\n',jpeg,'\nendstream');
  object(id+2,'<< /Length '+content.length+' >>\nstream\n',content,'endstream');
 });
 object(2,'<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.join(' ')+'] >>');
 const start=length;
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 for(const n of offsets.slice(1))add(String(n).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
export async function jpegZip(pages,signal,offsetPages=0){
 const pieces=[],directory=[];
 let offset=0;
 const header=(size,fields)=>{
  const v=new DataView(new ArrayBuffer(size));
  for(const [at,n,wide] of fields)if(wide)v.setUint32(at,n,true);else v.setUint16(at,n,true);
  return v.buffer;
 };
 if(pages.length>65535)throw RangeError('Too many pages for ZIP');
 for(const [i,{jpeg}] of pages.entries()){
  signal.throwIfAborted();
  const name=encode(i+offsetPages?'student-'+String(i+offsetPages).padStart(4,'0')+'.jpg':'0000-key.jpg');
  let crc=-1;
  for(const b of new Uint8Array(await jpeg.arrayBuffer())){
   crc^=b;
   for(let bit=0;bit<8;bit++)crc=crc>>>1^((crc&1)?0xedb88320:0);
  }
  const common=[[4,20],[12,33],[14,~crc,true],[18,jpeg.size,true],[22,jpeg.size,true],[26,name.length]];
  pieces.push(header(30,[[0,0x04034b50,true],...common]),name,jpeg);
  directory.push(header(46,[[0,0x02014b50,true],[4,20],...common.map(([a,...rest])=>[a+2,...rest]),[42,offset,true]]),name);
  offset+=30+name.length+jpeg.size;
 }
 const index=new Blob(directory);
 if(offset+index.size>=2**32)throw RangeError('Archive too large');
 return new Blob([...pieces,index,header(22,[[0,0x06054b50,true],[8,pages.length],[10,pages.length],[12,index.size,true],[16,offset,true]])],{type:'application/zip'});
}
