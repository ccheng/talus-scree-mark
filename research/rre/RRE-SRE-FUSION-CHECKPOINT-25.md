# RRE–SRE fusion checkpoint 25 — guarded end-to-end recognition comparison

PO continuation under existing RRE-23a–h authorization; LSDE on leave. Research only. No Batch E, production changes, deployment, merge, spending or acceptance-policy changes. Frozen SRE 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913; original RRE engine blob 1cb98649710a15045bab9fbaa6d82ca85bea131c verified at runtime.

## Execution

PR Actions run 46802776825, job 143193155260, success at 202340cdef69078caefb2c642985988cf9e02962. 48 distinct synthetic captures, three related layout families, automatic and manual =96 scan-mode evaluations, 48 valid and 48 invalid/insufficient. CP24 corpus extended with third layout, weak/dense/multiple marks and marked incorrect document. A frozen SRE readProfileSheet with 50 printed landmarks, no OCR text enrollment; B CP24 research identity + original V4 local geometry and RRE-13 adaptiveResponse (sigma floor .018, blank .90, other defaults); C CP24 identity + local affine/quadratic pose alternatives and frozen CP21 learned MC/NR models; D C plus regularized per-kind class prior shift EM and conditional exact multiple-subset diagnostics. C and D use same pose observations, no evaluation training/refit. D prior is estimated on first pose per sheet with training class prevalence and 20 pseudo-observations; same estimated prior applied to both poses; learned posterior/prior ratio is an approximation, not calibrated generative likelihood. Exact multiple-set shape does not change grading decision. B uses original local geometry, so comparison with C/D is not a pure inference ablation. Truth/unsafe labels used only after decisions. Original SRE baseline unchanged.

| Metric | A | B | C | D |
|---|---:|---:|---:|---:|
| Valid admitted /48 | 29 | 48 | 48 | 48 |
| Invalid admitted /48 | 30 | 0 | 0 | 0 |
| Ordinary MC correct /348 | 176 | 348 | 348 | 348 |
| Ordinary NR correct /180 | 70 | 180 | 180 | 180 |
| Ordinary wrong | 0 | 0 | 0 | 0 |
| Ordinary reviews | 70 | 0 | 0 | 0 |
| Ordinary not admitted | 212 | 0 | 0 | 0 |
| Unsafe accepted /48 | 0 | 8 | 12 | 12 |
| Whole eligible exact /36 | 4 | 36 | 36 | 36 |

All unsafe admissions are MC5 deliberately weak mark: B blank 8/12, review 4/12; C and D single A 12/12, nominal confidence ~.998–.999. All 36 multiple/dense MC or multiple NR cases withheld by B/C/D. A unsafe withheld includes retakes, not all evaluated at recognition stage. The dense MC2 generator comment says triple but actually marks every choice (4 or 5); the unsafe classification remains valid. Erasure remnant on blank NR has truth blank; conservative review is not separately credited in scoring; these were correctly recognized as blank in this corpus. Related synthetic photos and repeated modes, not independent sample; third family is a variation of same renderer. No physical iPhone or independent qualification. No candidate meets safety gate.

Hosted means: shared research geometry/identity 265.9ms all scans; baseline 361.7ms all scans; B original V4 + EM 148.6ms; C learned extraction and prediction 401.4ms; D additional adaptation/subset diagnostics 103.2ms, all admitted. Timing excludes decoding/enrollment/training; different work in B and C, not pure algorithm speed. No material gain from class-prior adaptation over C, and both more costly and more overconfident on weak case than B.

## Next / corrective ablation CP25b

Keep original EM as leading simplicity comparator, not selected product engine. Reuse frozen MC reference-v1 direct mark evidence policy on CP24 local pose hypotheses; compare each B/C/D with agreement guard and unguarded result on all previous cases plus new weak narrow/dark, broad/light and pale full-fill controls. No new thresholds, no NR change; diagnostic ablation of guard, not a claim of unified calibrated posterior. CP25b run 46803848181 initiated at 17fc9696dce7b9f037d2eb15977caf5c6f6f0b45. Full CP25 evidence committed in cp25-recognition-ci-results.json. Remaining research: common-geometry inference comparison, genuinely varied response prevalence and faint/erased/legitimate partial marks, explicit ambiguous state likelihood, model calibration/ablation, robust identity generalization, independent and physical device evaluation. No Batch E or product integration.
