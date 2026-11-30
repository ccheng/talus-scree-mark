# UCR1–UCR6 qualification

Candidate release: `0a540ec46e9ffbf8efc7145d`. Baseline: SGI development 886f2150. All work is in PR #22; no deployment authorization implied.

## Architecture
The confirmed blank profile fixes item identity and expected sites. Completed sheets use the existing PSA raster detector with marked-circle support, one-to-one correspondences, global content pose and bounded sub-pitch local translations. Two independent displaced blocks, reserved held-out observations, every row/column including decimal witnesses, complete raster verification and existing landmark/semantic conflict checks constrain the new path. Near-rival content poses are each tested rather than rejected merely for existing; competing verified poses retain the orientation gate. No change to grading identity, no unrestricted nonlinear warp. This is reuse of the PSA observation machinery, not a second unconstrained whole-page semantic discovery.

UCR integrates the existing offline CPAS handwriting model and PSA printed glyph bank. Only validated writing-box geometry is saved in the profile. Complete enrolled-region disagreement requires review; incomplete or legacy observations remain advisory, never replacing an OMR answer. Registration failures expose best attempted content geometry, without admitting answers. No original classroom data was committed.

## Evidence
Run 46334483331: all four jobs passed at d15d771; 109/109 unit tests. Synthetic locally shifted key and solid marked key both recovered all 224 outlines and all 18 answers, wrong-row control rejected. Run 46334824062: direct photographic tests passed for both automatic and manually ordered corners, wrong layout rejected in both cases. Actual writing model plus printed OCR corroborated 12/16 characters (one full NR, three partial); no confidently recognized character was wrong in this small fixture. The more demanding browser test using an actually authored profile initially rejected 179/224 geometry, because a weaker column-offset rival prevented local recovery. This led to the revised candidate search.

Run 46335270517, Chromium: actual authored profile, initial discovery fault injection only, genuine semantic NR recovery and enrollment, locally shifted key recovered 224/224 outlines, weaker rival failed, 15 exact suggestions and three unresolved NR entries. Teacher review filled unresolved entries; actual completed-sheet read and durable stored grade 18/18, zero pending. Full CI on the committed release must be checked before merge.

## Limits
Synthetic fixtures, including the browser enrollment recovery scenario, are not the Product Owner's actual photographs. Initial whole-page discovery in the browser test is fault-injected to exercise correction. No claim of independently verified handwriting accuracy, unrestricted local deformation, or successful recognition of the original problematic key. Browser automation is developer qualification, not independent ISTE approval. Three unresolved key answers demonstrate that successful registration does not imply complete mark recognition. No merges or deployment performed.
