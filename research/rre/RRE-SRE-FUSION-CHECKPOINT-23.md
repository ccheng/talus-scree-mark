# RRE–SRE fusion checkpoint 23 — mark-invariant geometry and missing-witness diagnostics

PO continuation under RRE-23a–h. LSDE on leave. Research only; no Batch E, product changes, merges, deployment, spending, or acceptance-policy changes. Frozen SRE 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913. Original RRE engine.mjs blob 1cb98649710a15045bab9fbaa6d82ca85bea131c verified identical to 24370921 and pinned at runtime.

## Executed experiment

Dedicated PR Actions run 46767928090, job 143073513737, successful at d8eaa72550fce8d4764fe5ea77c27c534f9ff064. Synthetic two-family corpus: CP22 matched controls, one additional curl direction/magnitude (-2.2,2.4) per family, displaced MC row (+8pt) with and without original curl, displaced NR row, changed title at same geometry. 18 distinct captures x automatic/manual =36 mode evaluations, 20 valid and 16 invalid. Automatic uses native SRE corner proposal as seed, manual uses supplied synthetic corners; original readProfileSheet unmodified. Baseline fixture profiles do not enroll printed-content identity features. Rectify enrolled and completed rasters to 1530x1980. Compare unmodified original RRE inferV4 using page seed, nativeAlign + inferV4, and new local weighted regularized affine/quadratic displacement fit on original exteriorSignature/findRingWitness (score>.38). Hold out entire rows for geometric prediction diagnostics. Select affine unless quadratic held-row RMS improves by >=0.1 rectified px. Printed question-number patch NCC not used in local fit. Actual generator mesh approximate inverse and photo projection used for evaluation only, not inference; source pixel RMS is approximate synthetic center error, not a physical metrology measurement. No acceptance rule or grade inference in this experiment.

## Geometry results (mean per-scan RMS source-image px, four mode evaluations per cell)

| Condition | Seed | V4 | Native+V4 | Affine | Quadratic |
|---|---:|---:|---:|---:|---:|
| Solid flat | .4274 | .4274 | .4274 | .4274 | .4274 |
| Pen flat | .4274 | .4274 | .4274 | .4274 | .4274 |
| Solid curved | 2.7840 | .4820 | .4968 | .4738 | .4593 |
| Pen curved | 2.7840 | .4807 | .5172 | .4747 | .4601 |
| Fresh pen curve | 3.9472 | .4510 | .4181 | .4898 | .4380 |

Frozen SRE flat read 8/8, curved read 0/12. SRE refined/accepted matrix available only on registered flat cases in harness, so no claim of measured SRE curved-center RMS or improved admission. All 720/720 expected MC sites on valid evaluations returned strong exterior witnesses. Held-row criterion selected affine 8/8 original curves, quadratic 4/4 fresh curves, affine 8/8 flat. New quadratic has only small gain on original curves; simpler original V4 is strong comparator. Native global adds no benefit on original curves, slight benefit on fresh direction; not a universal improvement. Hosted research compute 494–612ms per evaluation for native alignment, both V4 variants and polynomial diagnostics; excludes frozen SRE baseline, decoding and rectification. Not iPhone timing.

## Identity and coverage failure analysis

Frozen SRE withheld 12/12 displaced MC/NR row evaluations, but read 4/4 changed-title cases with the unenriched synthetic profile. This is a demonstrated limitation of this profile and baseline, not a claim about all SRE profiles or a new candidate admission. In eight wrong MC-row evaluations, every site of the moved row was absent from strong witnesses, 252/288 (87.5%) strong overall; conditional CV could look as good as valid geometry because missing observations were omitted. All valid row-label NCC with affine model >=.8937; moved row NCC -0.3093 to .1429. Explicit evidence of missing coverage and independent printed witnesses necessary; no threshold fitted or chosen. Existing title patch was too limited and did not distinguish changed-title from matching title in these images; correct broad/local distinctive content sampling and test same-layout changed text, missing text, repeated motifs and identity ambiguity. Cannot declare robust identity or safe registration recovery. Preserve original safeguards.

## Next

Compare full native RRE geometry hypothesis with original SRE and candidate local geometry, add explicit expected-site availability and alternative row hypotheses, independently validate printed-content identity using distributed distinctive witnesses (including changed content), then use candidate geometry in a separate guarded mixed recognition experiment. Preserve RRE-13 EM and learned-fusion comparators; no new EM inference result in CP23. Evaluate fresh families, real physical photographs and iPhone latency independently when authorized. Research choices: fresh curl and negative controls, synthetic mesh inverse scoring, weighted polynomial basis/ridge, original strong-witness threshold and CV complexity margin, independent MC label patch and limited title patch. No production threshold or model selected.

Reproduce using .github/workflows/rre-cp23-geometry.yml, generate-rre-cp23-geometry.py, verify-rre-cp23-geometry.mjs. CI log summaries persisted in cp23-geometry-ci-results.json; full artifact uploaded. Hosted CI is execution evidence, not independent qualification.
