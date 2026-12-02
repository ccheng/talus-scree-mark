# RRE-23f checkpoint 8 — actual lazy pixel evaluation

Research branch only. PO reconfirmed RRE-23a–h authorization; LSDE on leave. No product changes or Batch E.

Actual pinned SRE/CPAS source features evaluated on demand using a prefit geometric pool (196 training, 84 calibration). Three unused procedural families 17–19, same renderer; five groups per sheet selected by first normal, blank, weak, ghost, multiple. 49 translation nodes with prescribed narrow, broad and bimodal distributions, not calibrated geometry. Family 19 selected groups are all MC; NR tests are slots, not whole values. Exact decisions and interval containment verified on all 15 groups. Two-row parity with original cpasFusion geometric predictions also passed. No tuning on these cases.

| Case | Full / lazy bubble calls | Full / lazy processing ms | Correct / wrong / review |
|---|---|---|---|
|17|1764 / 176|16623 / 1651|3 / 0 / 2|
|18|1960 / 348|18017 / 3376|2 / 0 / 3|
|19|1225 / 85|11915 / 836|0 / 0 / 5|

Total 735 vs 113 group calls; 4949 vs 609 bubble calls; 46555 vs 5863 ms (7.94x). Actual isolated JS elapsed times, single run per arm, not iPhone measurements; setup excluded (404 vs 417 ms), fit 4688 ms. Order reversed for family 18 only. No statistical generalization or deployment threshold selection. Strong speedup partly reflects rapid referral to review, particularly bimodal condition. Zero observed wrong is not safety qualification.

Source and runner committed; runner not independently executed in Node/CI. Reproduce with node research/rre/verify-sre-lazy-pixels.mjs /path/to/frozen-SRE-checkout. See sre-lazy-pixel-results.json. Research choices: geometric pool only, prescribed support, deterministic selection and threshold .95; no final model selection.

Next: use actual image-derived pose distributions rather than prescribed ones, expand coverage to entire MC/NR sheets, perspective/local warp, boundary and missing evidence controls; measure repeated runs and browser/device cost, recover suppressed structural and semantic evidence. RRE-23h and physical qualification outstanding.
