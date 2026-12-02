# Checkpoint 26 — feature/inference factorial ablation

PO authorized comparing B with richer evidence; research only. Run 46806232078 job 143204835910 success at 902855f0a977af623a41457311faa2319dd916f3. Frozen SRE 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913. 75 distinct synthetic captures x2 modes, 102 valid and 48 invalid evaluations. All twelve methods admit 99 valid, reject all 48 invalid; 3 strong-blur retakes due to unobserved geometry. All ordinary responses denominator 1164 (768 MC,396 NR); 60 deliberately ambiguous separately. Same candidate local poses and evidence for controlled G/L factorial, fixed .95 decision; original B and Bmatched retain original threshold policy/differential score. G is trained regularized Gaussian shared covariance (LDA), not original physical generative mixture. Rich MC 82 group/49 choice features; NR 172/103, 196/192 training rows, small and correlated. Scalar group/choice 7/4. Fixed 80% diagonal shrinkage, .1 ridge. Temperatures fitted on prior calibration only; no evaluation refit. 

| Model | correct | wrong | review | retake | unsafe accepted | exact eligible scans /78 |
|---|---:|---:|---:|---:|---:|---:|
| B |979|71|78|36|8|48|
| Bmatched |976|65|87|36|9|48|
| C |990|46|92|36|24|49|
| D |989|48|91|36|24|49|
| G scalar |884|73|171|36|0|33|
| G scalar EM |888|74|166|36|0|13|
| G rich |834|68|226|36|0|11|
| G rich EM |884|68|176|36|0|9|
| L scalar |987|68|73|36|0|48|
| L scalar EM |987|68|73|36|3|48|
| L rich |990|46|92|36|24|49|
| L rich EM |996|48|84|36|24|49|

Original CP25b corpus: B/C/D and L scalar 732/732 ordinary correct; G scalar 722, G scalar EM 700, G rich 700, G rich EM 696, zero ordinary wrong. L scalar alone withheld all 60 unsafe without loss. On new pale205 MC: B/Bmatched 36/48 correct, 12 review; C/D/L scalar/L rich 48/48; G variants 0/48 correct, 48 review. Pale225 MC B 31 wrong across two modes (Bmatched 25), other variants zero wrong; L rich EM 7 correct, others zero, remainder review. Rich Gaussian does not improve ordinary coverage over original B or scalar Gaussian with adaptation. Rich logistic vs scalar reduces ordinary wrong 68->46 but adds review 73->92; mostly NR. EM shifts coverage but no consistent improvement. Full raw results in cp26-feature-ablation-ci-results.json.

## Fixture defect and interpretation
New full-fill generator uses opaque RGB ellipse, including NR with dark printed digits inside bubbles. Pale ellipse replaces dark glyph pixels with lighter pixels, violating additive darkening. Direct source inspection confirms both generator and printed-glyph renderer. At pale180/205 none of the 24 NR responses per condition were correctly decoded by any method. This is not credible physical pencil simulation. Earlier opaque fill fixtures may also change glyph pixels; prior results remain synthetic characterizations, not physical proof. Do not attribute NR performance difference to better model alone. MC has letters outside bubbles and is less directly affected; valid pale205 MC comparison still useful. No candidate selected. Corrective recommendation: darkening-only or multiplicative compositing for all new pale NR controls, preserve glyphs, assert no lighter pixels before photo transform; same labels/poses/conditions and paired ablation. Preserve CP26 as flawed historical evidence. Consider original B plus physical multivariate likelihood/latent amplitude, not conclude all generative approaches inferior from regularized LDA. No production work, deployment, merge, independent or iPhone qualification. 
