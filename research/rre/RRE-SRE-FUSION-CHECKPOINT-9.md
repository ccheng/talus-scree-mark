# RRE–SRE fusion checkpoint 9 — image-derived pose inference and provider reliability failures

Existing PO authorization RRE-23a–h confirmed; LSDE on leave; research only. No production modifications or Batch E. Frozen source baseline 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913.

## Executed
- Actual pinned SRE ring and printed-landmark features from fresh synthetic families 20–24 (same renderer). Fixed four-sheet translation training, no refit. 169 translation hypotheses ±3px at .5px increments. Truth not supplied to the pose predictor. Joint posterior mean errors .0719/.0447/.1789/1.5676/2.9757px for ordinary/combined/shadow near boundary/out-of-range/obscured print respectively. Out-of-range edge mass .99054, near-boundary .70029. Both indicate support truncation risk, not a validated threshold.
- Occluded print joint mean error 2.9757px versus ring mean .0418px. Print-only 3.6124px. All 12 witnesses returned correlation arrays but zero satisfied legacy quality gates, median peak .18336 vs .97007–.98499 in intact cases; median peak margin .01428, 8 boundary, 9 ambiguous. Ring/joint mean disagreement 2.93894px. Five exact joint-mean replay checks passed. Preserve continuous measurements, quality and conflicting evidence; no hard fallback selected.
- Image-derived posterior response integration on two selected groups each in families 20–21, same frozen geometric pool (196 training, 84 calibration), no refit on these cases. Exact finite-grid decision and interval containment matched 4/4. Exhaustive 676 vs adaptive 57 group calls; 5070 vs 374 bubble evaluations; 41778 vs 3083 ms recognition-only elapsed in isolated JS, 13.55x. Geometry 5471 ms total for these cases measured separately, reference setup 204 vs 208ms. Not repeated or device timings. Nominal/mean/MAP/oracle/exhaustive/adaptive decisions all identical for these four groups: two correct normal MC, one wrong weak NR slot classified blank (posterior .978097), one weak NR slot review. Oracle false blank establishes failure not explained by pose alone. No full NR or wrong-sheet qualification.
- Diagnostic artifacts committed and reproducibility harness added. Actual JS execution performed; Node/CI harness not independently executed. No calibration of pose distributions, no independent physical evidence, no production acceptance threshold selected.

## Disposition
Continue research, not deployment. Prioritize weak-mark/blank/erasure distinction, quality-conditioned provider reliability, geometry support expansion and explicit observability versus identity. Use new family controls rather than treat inspected cases as held-out reserve. The finite-grid certificate is valid only conditional on the supplied support, weights and model, not a guarantee of recognition correctness. Research choices include two response groups per sheet, three evidence-provider variants, synthetic witness masking, 169 nodes and .95 nominal threshold. RRE-23h outstanding.

## Reproduce
node research/rre/verify-sre-image-derived-pose.mjs /path/to/frozen-SRE-checkout

Evidence: sre-image-derived-pose-results.json; sre-image-derived-response-results.json; sre-pose-provider-diagnostics.json.
