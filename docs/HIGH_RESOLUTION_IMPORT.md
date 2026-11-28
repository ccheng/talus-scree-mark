# High-resolution image import

The [development preview](https://ccheng.github.io/talus-scree-mark/cpas-preview/?cpas=preview) accepts JPEG and PNG up to 50 megapixels, 8,192 pixels per side, and 20 MiB compressed. A common 8,064 × 6,048 photo is 48,771,072 source pixels and becomes 2,400 × 1,800 working pixels, or 1,800 × 2,400 after a quarter turn. Large PNG imports are limited to a single frame and ordinary channel depths. Use the in-app camera or export a JPEG when the input format or limits prevent import.

The app validates the compressed structure before browser image loading and serializes import preparation and decoding across template, completed sheet and CPAS blank workflows. For inputs larger than 24 MP, the local image is drawn directly into a working-size canvas when ready. This bypasses the eager full-image decode request and avoids creating a source-size canvas or an intermediate JavaScript bitmap. The browser controls native decode allocations and any subsampling. The image element applies embedded orientation, including mirrors. Cancellation discards the pending import, detaches the image or aborts the compressed read as applicable, and revokes the local object URL. Canvas pixels and local scan storage retain their existing dimensions.

I inspected the WebKit canvas and CoreGraphics decoder source for oriented drawing and native subsampling. Neither the code path nor desktop measurements establish peak native memory, a Safari decode guarantee, or behaviour on a particular iPhone.

- [WebKit canvas image drawing](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/canvas/CanvasRenderingContext2DBase.cpp)
- [WebKit CoreGraphics image decoder](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/graphics/cg/ImageDecoderCG.cpp)
