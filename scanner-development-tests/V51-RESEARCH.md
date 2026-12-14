# V51 portrait scanner research preview

Baseline V50 package f6a2b9c1. V49 remains pinned. This revision changes scanner discovery for portrait stacks. No change to recognition thresholds or grading rules.

## Physical questions

- On the clean full-page form, does an independent crop rescue the weak NR identity? Does a fully witnessed grid fit the local geometry model? Verify 17 MC and 2 NR against the teacher reference without supplying counts.
- On the scratch-heavy form, are both NR blocks retained and are overlapping row candidates explained by actual grid sites? Confirm all MC rows independently.
- Compare the cropped control with the previous export across every field. Investigate any differences before classroom use.

## Interpretation

The v50 diagnostics retain the existing aggregate fields. Regional searches now count individual crop attempts. The v51 section adds aggregate rejection and recovery counts. Secondary crops are transformed back into first-page coordinates. Two distinct successful peers must agree across all 42 sites when the first crop fails. All accepted candidates still need independent ring evidence. A local fit after an affine rejection requires every site to have at least three ring witnesses. The fit predicts each digit from neighbouring rows and checks lateral spacing, decimal placement and overall prediction error.

An affine failure and a local success can be recorded for the same grid. Partial candidates, unresolved overlaps and aliases count row observations across samples. Stable headers and adjacent numbered rows count spatial hypotheses. A conflict can leave a nonzero cluster count with zero accepted items because the complete layout is still blocked. No student records or coordinates are exported by these counters.

## Test scope

Run node --test scanner-development-tests/scanner-v51.test.mjs and the full scanner test suite. The synthetic crop integration test simulates classifier output and supplies generated ring pixels with known offsets. It checks geometry transfer and subsequent consensus. It cannot establish classifier performance on real scans. Keep the source PDFs on the teacher device.
