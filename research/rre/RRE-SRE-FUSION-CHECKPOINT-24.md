# RRE–SRE fusion checkpoint 24 — explicit geometry coverage and distributed document identity

PO continuation under RRE-23a–h. LSDE on leave. Research only; no product changes, deployment, merge, spending, Batch E or acceptance-policy changes. Frozen SRE 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913; original RRE engine blob 1cb98649710a15045bab9fbaa6d82ca85bea131c checked at runtime.

## Executed experiment

Dedicated PR Actions run 46798740550, job 143179367835, successful at 240c472ac0e27118afc168b62036ad07f038f1bd. All 52 scan-mode evaluations completed; full diagnostic artifact uploaded. Persisted CI summaries in cp24-identity-ci-results.json. Two existing synthetic layout families, 26 distinct photos x automatic/manual. CP23 controls plus local heading change, erased title, repeated title and valid additional blur/curl, independently rendered enrollment of different-title same-geometry alternative. No real student/assessment materials. Auto uses SRE corner proposal as seed; manual uses synthetic photo corners. Frozen SRE readProfileSheet compared both with and without original enrollPrintedLandmarks (50 per enrolled profile); no changes to either comparator. Neither comparator has OCR/document text references. Research candidate uses original RRE exterior signatures and witnesses, weighted affine/quadratic local deformation, held-row prediction and direct contour support, enumerated fractional-pitch shifted-row alternatives, and expected-site availability. Reference-only printed tile enrollment excludes nearby bubbles and NR writing boxes; selects textured two-axis print patches; local bounded normalized image correlation and ink-presence measures, with separate missing/contradicted states. Expected and alternate enrollment are separately scored. Fixed diagnostic rules and margins, not a joint calibrated posterior or production authorization; no grading inference.

## Results

| Condition | n | SRE read (both) | RRE consistency outcome |
|---|---:|---:|---|
| Solid flat | 4 | 4 | 4 consistent |
| Pen flat | 4 | 4 | 4 consistent |
| Solid curved | 4 | 0 | 4 consistent |
| Pen curved | 4 | 0 | 4 consistent |
| Fresh pen curvature | 4 | 0 | 4 consistent |
| Valid extra blur/curl | 4 | 4 | 4 consistent |
| Displaced MC flat | 4 | 0 | 4 contradicted |
| Displaced MC curved | 4 | 0 | 4 contradicted |
| Displaced NR | 4 | 0 | 4 contradicted |
| Alternate enrolled title | 4 | 4 | 4 other |
| Changed local heading | 4 | 4 | 4 contradicted |
| Missing title | 4 | 4 | 4 unknown |
| Repeated title | 4 | 4 | 4 contradicted |

Valid 24/24 candidate consistent vs 12/24 SRE read (both baselines). Invalid/insufficient evidence 0/28 candidate consistent vs 16/28 SRE read (both). 20 contradicted, 4 other, 4 unknown. All 4896 expected bubble observations strong and all 960 expected tile observations matched on valid cases, including NR geometry. Counts repeat sites/tiles across captures and modes; not independent observations. Valid mean tile loss .00788–.01791. Other-title expected loss .16562–.18311 vs alternate .00743–.01672. All displaced rows identified by explicit geometric alternatives, including eight MC negatives with same text. Local text, repeated text and missing title distinguished. Duplicate identity test calls the explicit known-duplicate flag, yielding unknown on all 24 valid evaluations; this tests policy only, not automatic duplicate discovery. Research candidate time 242–296ms, mean 257.1ms hosted compute excluding original comparator(s), image decoding and enrollment; includes rectification and both tile sets, not physical iPhone timing. No candidate end-to-end reading, response recognition or authorization measured.

## Interpretation and limitations

Promising controlled evidence that mark-invariant deformation plus content/coverage can separate these synthetic conditions. Prior CP23 limited title patch failed; distributed print now discriminates on these fixtures. Existing SRE printed landmark enrollment did not prevent these specific text-only mismatches; this is not a claim about fully enriched OCR/semantic-reference profiles. Data remain two related synthetic layouts, with repeated images/modes and many blank wrong-form controls. Candidate uses fixed sequential diagnostic rules and separately selected alternate tile sets (different counts and possible selection effects), not normalized common-support likelihoods. Tile correlations overlap and local searches could spuriously align repeated motifs; no calibrated identity probability or validation of printed-content changes only in previously blank regions. Missing title test intentionally insufficient evidence, not proof of a different document. No independent evaluation, no real photographic qualification, no product readiness claim.

## Next

Guarded end-to-end research on common mixed photographic corpus: carry explicit document/geometry hypotheses into recognition; compare unchanged frozen SRE, original RRE V4 + RRE-13 empirical Bayesian finite-mixture EM, CP21 learned fusion, and adaptive Bayesian/learned fusion with arbitrary-mark-set hypotheses. Retain separate identity evidence, record geometry and recognition errors, whole-sheet coverage, wrong automatic responses, unsafe/review decisions and cost. Do not treat research consistency as production admission or tune on the evaluation split. Include fresh independent layout/print variation, incorrect documents with marks, weak/erased marks and ambiguous geometry. Compare common-support content scoring and richer semantic factors in parallel only where needed; real image and iPhone qualification still outstanding. No Batch E or integration authorized.

Research decisions: same-geometry alternate enrollment, added print controls, bounded tile search, fixed diagnostic thresholds and polynomial selection. No new EM recognition experiment in CP24.

Reproduce with .github/workflows/rre-cp24-identity.yml, generate-rre-cp24-identity.py, verify-rre-cp24-identity.mjs.
