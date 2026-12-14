# DADE acquisition study 1

Base v54 package 57f7bb0ccbe42f3957eb1897fac8f2a091b8af3f. Development instrumentation only. The live v54 experiment remains available. Preserve both pins in gh-pages retention.json. No assessment data belongs in Git.

## Reproduction

Run `node scanner-development-tests/v55-benchmark.mjs` from the repository root with Node 24, Python 3, Pillow and Liberation Sans installed. Python generates synthetic raster inputs for development only. The scanner still runs entirely in browser JavaScript. Compare output against v55-results.json. Run `node --test --test-concurrency=3 scanner-development-tests/*.test.mjs`. V54 passed 638 of 650. The research branch passed 646 of 658 with the same 12 failures.

Each split has four raster pages of 17 MC and one four-slot NR. MC selections use independent seeds. Both splits reuse the same layout, NR strings and blur/translation schedule. This is a reproducibility check with unseen MC selections only. It is unsuitable for final qualification or threshold tuning. There are no real handwriting samples or secure scans. Each page includes one blank, one double mark, one light mark and simulated erasure residue. Paper, borders and the NR digit interiors are simplified.

## What the numbers mean

- A uses the exact synthetic transform with readBubbleRegions. B fits an affine transform using unique detected MC outlines near template sites, with held-out rows. B extrapolates outside the MC region for NR. Neither runs CP29 scoring.
- C runs the native detectors with a strict single-page eligibility rule. MC requires four measured sites, a header and unique printed identity without conflict. NR requires a single complete usable grid. This isolates acquisition and omits the product's multi-page rescue, teacher confirmation and full key path. A separate consensus probe uses the raw detected rows with no NR exclusions. Neither is the complete marking workflow.
- D injects a deterministic veto on page three of C to check attribution. Its loss is artificial. It estimates no real authorization rate.
- The same-symbol and joint probes use the identical exact NR coordinates. These simplified circles omit printed interior digits. Do not rank readers from this sample.
- Missing includes unavailable readings. Review includes flagged multiple marks and any D vetoes. Correct and wrong count exact, automatically resolved responses including blanks. Multiple flags are a subset of review. Each row balances total = missing + review + correct + wrong.

## Operational boundaries

For failed student registration, measure only when print is the sole failed check with supported geometry. Use the attempted corners, including the last native pose retry. Return counts only. A single reading indicates observability, never independent correctness. Separate calibration from final marking because a page may occur in both. Skipped geometry and unknown failures stay ineligible. If discovery fails before enrollment there is no student measurement.

On unresolved portrait MC consensus with validated NR geometry, compare the same pages against a structural gap hypothesis. The trial requires stable anchors, an adjacent spacing check and at least three distinct sheets with actual ring evidence. Baseline rows and trial rows are intermediate counts. Only trialComplete indicates full structural consensus. No trial rows enter enrollment. Section boundaries, missing terminal rows, and physical print defects still need further study.

The independent NR policy replay is test-only. It takes two frozen complete transcriptions. Unknown characters cannot be filled from the other channel. Exact slot and numeric comparison are separate experimental policies. Production normalization and scores remain unchanged.

## Next qualification

Run physical 17 MC and 27 MC forms, fresh layouts, missing and changed headers, wrong forms with identical geometry, localized handwriting and distributed print replacement. Compare to v49 and v53. Require teacher references for accuracy, false awards and false denials. Keep candidate responses and images local. A complete PDF-to-grade harness, empirical identity-veto replay, independent writer splits and calibration remain outstanding.

## Findings

The unseen MC seed gave 62 correct, zero wrong and six reviews out of 68 in A and B, including four correctly flagged double marks. NR went from four exact to three exact and one review. The strict C rule admitted only four MC responses and no NR. D suppressed one of those four by design.

Multi-page alignment succeeded on all four sheets. Raw consensus found 26 clusters. Providing the known NR exclusion reduced that to 16, with nine accepted and seven pending. Existing targeted recovery increased accepted rows from nine to 15. The structural trial added none beyond targeted recovery. The development split likewise reached 16 with either method. Both layouts remained blocked. Trace absent clusters and filled or multiple-mark ring losses before promoting this change. The 17/17 structural tests start with intact ring observations, a condition that may fail in real acquisition.

The supplied exclusion is an oracle control. Compare like with like across controls only. Single-page response counts and distinct template row counts have different denominators. The raw synthetic grid lacks realistic printed digits and the same-symbol and joint results are acquisition probes only.

## V56 preliminary raster experiment

Run `node scanner-development-tests/v55-benchmark.mjs --raster-probe`. The additional mode is development-only. Its files are outside the browser application. It keeps the same MC detector and rechecks proposed missing sites with the existing outline sampler using the median radius of observed choices. It needs two observed circles, header support and no declared conflict. Projected sites remain tagged. No answer or key is consulted in reconstruction. Coordinate truth is used only after reconstruction.

Across the four evaluation sheets the double-mark row was numbered but only two outlines were detected each time. The scanner ordinarily needs at least three to cluster that row. After remeasurement both splits reached 17/17 rows when given the known NR area. All 68 predicted sites in each reconstructed layout were within one PDF point of the corresponding labelled truth. Maximum errors were 0.270 and 0.300 points, respectively. Removing the supplied exclusion left 17 accepted and ten extra pending clusters. The full layout remained blocked. This is a paired exploratory result on previously examined synthetic forms. It is neither blind qualification nor proof of physical improvement.

Next challenge the sampler with wrong shapes, solid unrelated ink, changed forms and irregular option counts. Evaluate with actual detected NR masks, inspect ownership of the ten pending clusters, and test against fresh geometry before considering operational integration. Keep v54 live pending physical comparison.
