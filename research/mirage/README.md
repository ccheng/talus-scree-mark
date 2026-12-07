# Mirage R1–R4
Product Owner authorized isolated research. Base: qualified R8-V5 integration. No application, deployment or existing benchmark changes. No student data or original user photos. No paid API or GPU; use existing GitHub Actions allowance. Stop if a paid dependency is required.

R1: official Apache-2.0 engine 4.2.2 and 2-bit model revision 76c1e9e, pinned by resolved immutable revision and published hashes. Use only synthetic inputs, local static HTTP, external request blocking, offline inference after initialization. Record raw JSON, timings, WASM heap bytes (not total process memory), asset bytes and requests. Desktop Chromium/WebKit are not physical iPhone Safari. Offline reload/service worker and physical memory/latency remain separate tests.

R2: after R1, freeze the existing 41-photo corpus and synthetic keyed crops. Compare full-page OCR versus rectified tiled/row/question crops; measure exact label identity, false positives, abstention, localization and per-page elapsed time, including 1 vs 11. Use separate tuning and held-out partitions.
R3: compare against existing OCR/semantic discovery on identical inputs and keys. Preserve strict bubble geometry; never turn hallucinated scene descriptions into grading evidence. Report raw and reconciled metrics separately.
R4: explore evidence fusion, guard against false associations, quantify teacher intervention and latency. Recommend integration only if demonstrated gains and local/offline iPhone viability. No product changes without separate authorization.

References: https://cactuscompute.com/blog/mirage ; https://huggingface.co/Cactus-Compute/mirage/blob/main/mirage.cact ; https://huggingface.co/Cactus-Compute/cactus/tree/main/releases/4.2.2 ; https://github.com/cactus-compute/cactus ; ABI example https://github.com/TechVenom/mirage-demo-ocr/blob/main/wasm-app/app.js (independently authored probe, not bundled third-party code).
