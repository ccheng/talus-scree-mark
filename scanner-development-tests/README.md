# Native scanner geometry — development increment 1

Base: e3e328176d22c2d8d08e28e8ffc2ee0e3e048278 (deployed scanner test snapshot; isolated branch, not a deployment).
- Preserve the rotated PDF.js viewport dimensions, in points, through rendering, stack reference, scanner discovery, worker enrollment and reading.
- CP29 uses an integer rectification raster and caches native engines by the exact page dimensions. Photo calls retain their original orientation-only path.
- Key candidate search uses key-native PDF dimensions when available. The existing common-transform recovery and registration gates are retained; independent per-block key geometry is not implemented in this increment.
- No assessment scans, keys or results added. No service-worker manifest or deployed branch modified.
- Pure helper controls were exercised in the authoring runtime; run `node --experimental-default-type=module --test scanner-development-tests/native-pdf-page.test.mjs` for reproducible unit tests. Browser integration and independent verification are pending. This is not an accepted or deployable release.
