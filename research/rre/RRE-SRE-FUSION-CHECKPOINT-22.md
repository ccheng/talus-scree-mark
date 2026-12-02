# RRE–SRE fusion checkpoint 22 — matched ink × curvature diagnosis

Existing RRE-23a–h authorization; PO explicitly directed continuation. LSDE on leave. Research only; no Batch E, production code, merge, deployment, spending or acceptance-policy changes. Synthetic fixtures only. Frozen SRE 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913.

## Executed experiment

Dedicated PR Actions run 46710432860, job 142868096586, successful at research commit 1f86fde4c6cbd35c20bd8c3b10bd78c51cd441fa. Matched solid/pen × flat/curved response photographs derived from checkpoint 21 generator; same truth, perspective, shade and underlying layout within each family. Curl across=1.3/down=1.6, same as CP21. Preserves original pen RNG sequence; exact JPEG identity with CP21 not independently verified. Two layouts, four valid captures and one wrong-row capture each, automatic/manual: ten distinct captures, 20 mode evaluations. Frozen readProfileSheet executed unmodified with the existing calibrated blank profile. No oracle pose in automatic mode; manually supplied synthetic corners in manual mode. No mark-model decisions scored; registration diagnosis only. Full diagnostics artifact uploaded; CI log summaries committed in cp22-registration-ci-results.json.

## Results

| Condition | Registered | Retake |
|---|---:|---:|
| Solid flat | 4 | 0 |
| Pen flat | 4 | 0 |
| Solid curved | 0 | 4 |
| Pen curved | 0 | 4 |
| Wrong row | 0 | 4 |

Valid flat 8/8 read; curved 0/8 read. Every curved evaluation returned response-geometry, not page-corners or a reported identity conflict. All four NR blocks remained verified in all curved cases. For each ink style MC support was family 1 automatic 15/32, manual 21/32; family 2 automatic 16/40, manual 26/40. All flat MC bubbles supported. Wrong-row controls: MC fully verified, numeric-2 unverified with 38/42 supported, all other blocks verified. No wrong-row admission. Identical outcome and support counts across ink styles for each matched cell.

## Interpretation and next

Curvature sufficient to cause rejection in this corpus; pen marks not necessary. Does not establish all curvature behavior or physical causes. Failure localized to MC response geometry; why local fitting fails still unknown. Corrective experiment should compare existing RRE native mark-invariant outer-contour alignment against SRE, measure independent held-out geometry error and test local MC warp hypotheses against displaced MC/NR rows and different-content negatives. Do not authorize by merely ignoring failed MC blocks or reducing thresholds. Need fresh deformation controls and real device qualification. Existing RRE empirical Bayesian finite-mixture EM (RRE-13) must remain a separate comparator: it estimates blank/single/double-mark class priors with regularization, marginalizes a local residual offset, retains V4 geometry; compare fixed vs adaptive priors and learned likelihoods, accounting for restricted cardinality and calibration differences. No new EM performance results or independent qualification here.

Reproduce: .github/workflows/rre-cp22-registration.yml; generate-rre-cp22-registration.py; verify-rre-cp22-registration.mjs. Choices: matched two prior layouts, original curl and pen settings, same photo geometry and lighting, frozen baseline, PR CI, explicit wrong-row assertion. Related synthetic generator and auto/manual repeat evaluations are not independent physical photos. No confidential data.
