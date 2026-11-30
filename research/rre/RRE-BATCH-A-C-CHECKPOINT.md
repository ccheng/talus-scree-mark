# RRE Batches A–C — PSDE checkpoint

Authorized research: RRE-15 through RRE-22. DTR-R5 and product code unchanged; LSDE on leave. This is an exploratory checkpoint, not a production architecture selection or independent acceptance. Existing eight-objective research programme retained.

## Evidence
- RRE-15–17: `response-hypotheses.mjs`, `RRE-15-17-RESPONSE-HYPOTHESES.md`. Exact subset enumeration to 12 choices removes the <=2-mark structural assumption. On the triple scenario, 24 incorrect automatic subsets with the restricted comparator versus zero with the generalized comparator. Overlapping weak/ghost likelihoods reduce observed false decisions but drive weak and blank recognition coverage to unacceptable levels in some scenarios. Leave-one-out shrinkage tested; guarded adaptation loses some useful coverage. Score-domain characterization, reused seeds.
- RRE-18–20: `benchmark-morphology-fusion.mjs`, `RRE-18-20-MORPHOLOGY-FUSION.md`. Actual CPAS spatial feature extractor/frozen ExtraTrees assets. At nominal .95 cutoff, morphology increased correct shifted patch decisions from 111 to 227 of 300 but made 12 false-mark decisions; learned joint model made 13, with no coverage gain. Same-renderer temperature calibration does not transfer reliably to shifted erasure morphology. Do not equate calibrated patch scores with exact response confidence.
- RRE-19b: `benchmark-frozen-handwriting.mjs`, `RRE-19B-FROZEN-HANDWRITING.md`. Existing adapted CNN and gate on stylized strokes: ordinary digit 115 correct confident, 45 withheld of 160, 11/112 negative cells accepted. Shifted digit 19 correct confident, 141 withheld of 160, 0/112 negative cells accepted. Gate is insufficient for authoritative recognition; real handwriting and response-level corroboration remain unqualified.
- RRE-21–22: `document-hypotheses.mjs`, `RRE-21-22-DOCUMENT-HYPOTHESES.md`. Feature-domain competing identity hypotheses; geometry-only accepts 39/40 same-geometry different-text documents, descriptor+geometry accepts 0/40. Bounded local registration increases acceptance of valid warped documents from 7/40 to 35/40 in joint configuration. Noisy valid documents largely withheld. Abstract descriptors are not extracted from images.
- RRE-22b: `pose-response-inference.mjs`, `RRE-22B-POSE-RESPONSE.md`. Pixel-domain local row rendering and modular pose marginalization. Independent white-band calibration increases dense correct exact-set recognition from 0/48 to 48/48 at fixed .985 threshold; blank, faint, ghost and triple rows all withheld. Marginalization does not clearly improve this easy-pose corpus. Identity assumed known; no full-sheet or physical-device claim.

## Candidate architecture (provisional)
1. Enrolled blank and immutable template semantics, revision and answer key identity; independent document evidence and explicit reject/unknown/ambiguous outcome. Identical visual forms cannot be distinguished from pixels alone.
2. Global correspondence and bounded deformation using printed witnesses, with spatially separate held-out validation; prevent deformation from absorbing incompatible layout changes. Use plausible registration alternatives only where they matter.
3. Independent local background/noise and observability measurements outside marked areas, with quality gating.
4. Signed residual ink and shape/texture as separate evidence channels; evaluate correlated learned features with joint training, not uncalibrated probability multiplication. Preserve disagreement and out-of-distribution uncertainty.
5. Exact response hypotheses with arbitrary marked sets within research limits; blank/weak/erasure ambiguity explicit; use response-level calibration and abstain where evidence is insufficient. Separate literal observed marks, review policy and grading. Do not let the answer key influence inference.
6. Handwriting and printed semantic OCR are distinct: handwriting remains advisory and cannot supply missing bubble answers. OCR/document features may help identity without assuming a handwriting classifier generalizes to printed text.
7. No grading on unqualified identity or unobservable geometry; retain independent verification and data locality.

## What remains
A–C initial experiments completed; no fully unified end-to-end image engine selected or qualified. Need focused correction: improve review burden and calibration with independent local null observations, explicit shift/disagreement tests, and full-sheet integration using actual extracted document features. Test competing layouts with altered question numbering/labels and identical geometry, and unknown/indistinguishable cases. No use of private material in CI.

Proposed adjustment for next authorization:
- D / RRE-23: independent photographic benchmark, fresh sealed layout family holdouts, realistic faint/erasure/partial marks and identity negatives; compare at matched coverage and report response- and sheet-level outcomes including withheld captures. Do not tune on sealed reserve.
- D / RRE-24: extend private offline replay only after candidate API and identity gates stabilize; qualify iPhone local file import, no HTTP traffic, clearing, aggregate-only export. Actual confidential photos stay local.
- D / RRE-25: measure complexity, memory, repeat scans and latency, optimize exact-set computations beyond enumeration if justified (cardinality dynamic programming, pruning/verification); measure on iPhone. Keep research D separate from production.
- E / RRE-26–28: architecture ablation and convergence; calibration and independent acceptance; reference implementation and handoff when PO authorizes. No LSDE assignment now.

## Reproduction
`node research/rre/verify-batches-a-c.mjs` runs exact committed metrics checks, including CNN. Research-only workflow runs on pull requests to develop. Execution in isolated JS completed for the experiments; actual Node CI reproduction and independent review not yet verified. Source parity checks for existing CPAS components performed before execution. No production changes, merges, deployment or new agents.
