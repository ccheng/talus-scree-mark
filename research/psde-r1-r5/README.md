# R1–R5 — joint printed response inference
PO authorized 2026-12-04. PSDE acting LSDE; Mini-Charter v5.1; issue #30.
Control 813ca09c776f233548006d640a4d93ef6f4b0910 (CP29 editor/metrology); frozen CP28 9156b8cda7d0a020240741fd0e68caa78ae56cf2. Isolated research only. No product promotion, privacy compromise, paid services, automatic acceptance or policy relaxation. Independent IRE/ISTE evaluation.
## Work
R1: replay pinned ring metrology under digit-1 displacement, radius bias, row contamination, ellipse, observed/inferred eligibility, missing rings; per-site center/radius errors and false repairs.
R2: robust leave-row-out lattice, class-specific size, independently supported ring fit and glyph-position likelihood; font-specific offset instead of raw ink centroid; test contradictions and abstention.
R3: robust column-axis estimate for writing-frame search; independently validate actual rectangles against unchanged bubble mapping and exclusions. Test missing/partial/ambiguous frames and adjacent blocks.
R4: expected MC/NR totals as soft candidate ranking and bounded recovery priors after hard image gates. Deliberately wrong counts, no invention, no override of contradictions.
R5: machine-font glyphs with labeled symbol and geometry, synthetic training and independent font/render/capture holdouts, compare classical/SVM/ANN/CNN as warranted. Generalized A–Z is feasibility research, not production scope.
## Initial R5 local experiment
Run OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python research/psde-r1-r5/font_probe.py with Python, numpy, OpenCV, Pillow, sklearn, fontconfig and named fonts. Script emits font file hashes. Full image HOG linear SVM: 2157/2220 correct, 595/600 digits, 1502/1560 letters, 59/60 digit 1, 60/60 empty. Calibration on Lato targets >=99.5% accepted accuracy; frozen margin .22 yielded 34 wrong among 2154 accepted test samples. Core crop: 2150/2220, 49 wrong among 2166 accepted. Go and Andika family-held-out; Liberation Mono shares superfamily with training. I/T and O/0 dominate errors. Single renderer; no physical validation or marked/unknown glyph negatives; no automatic acceptance. No font files or model weights committed. Snapshot is a transcription of the local run, not CI reproduction.
## Qualification
Evidence must distinguish controlled stimulus and physical accuracy. Matched risk/coverage; report by font, symbol, condition and capture; independent evaluation; native-browser performance and privacy; freeze evidence/handoff before product integration. Early results do not complete R1–R5.
