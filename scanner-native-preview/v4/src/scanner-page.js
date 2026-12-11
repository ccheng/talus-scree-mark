export function nativePdfPage(width,height) {
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<2||height<2||width>1440||height>1440)throw new RangeError('Unsupported PDF page size.');
 return {width,height,orientation:width>height?'landscape':'portrait',units:'pt',origin:'top-left'};
}

export function engineRaster(page,scale=2.5){
 if(!Number.isFinite(scale)||scale<=0)throw new RangeError('Invalid raster scale.');
 const width=Math.ceil(page.width*scale),height=Math.ceil(page.height*scale);
 if(width*height>13_000_000)throw new RangeError('Unsupported registration raster size.');
 return {width,height};
}

export function scannerEngineKey(page){
 return `pdf:${page.width}:${page.height}`;
}
