# DADE V71A development benchmark

No runtime changes. Keep V69 deployed. This milestone isolates acquisition errors and compares frozen handwriting readers. All sources are synthetic or public.

## Acquisition

Run `node v71/forms.mjs` from scanner-development-tests. Three layouts (9 and 17 four-option MC, 26 five-option MC) each have a section gap and two NR panels. Five independent donor renderings feed recurring discovery. Each layout has four target conditions including multiple marks, blanks, light fills and translations. Multiple flags count as correct classification. Missing pages stay in the denominator.

| Path | Registered or supplied | MC correct / 208 | NR exact / 24 |
|---|---:|---:|---:|
| A exact | 12 | 156 | 18 |
| B known layout | 9 | 104 | 12 |
| C recurring discovery | 9 | 104 | 12 |
| D experimental translation after C failure | 12 | 156 | 18 |

The 13 px diagonal displacement failed registration on all three layouts. D votes for a unique translation and reapplies the existing registration checks. The returned fit describes residual motion after translation. All 52 light MC marks were read as blank even in A. Their gray value 153 lies above the reader's dark pixel cutoff 145. An exploratory local paper minus centre contrast rule classified 208/208 in A and D. Both probes were developed on these fixtures. NR numeral ink, real erasures, handwriting, rotation, scaling, arbitrary wrong forms and scanner variability are absent. The harness calls scanner geometry and measurement functions directly. It bypasses PDF ingestion, identity, key processing and grading. Neither probe can authorize a grade.

## Handwriting

Replay V70 per its README in a fresh scratch directory. Keep its locally fitted heads and raw rows. From alberta-scanner-test/src with the same environment run

    curl -fL https://www.csie.ntu.edu.tw/~cjlin/libsvmtools/datasets/multiclass/usps.t.bz2 -o "$OUT/usps.t.bz2"
    sh ../../scanner-development-tests/v71/generate.sh
    python ../../scanner-development-tests/v71/reliability.py

USPS test labels 1–10 map to 0–9. Scale 16 px to 22 px with a three-pixel margin. The 512 new synthetic rows sample 2007 public digit images with replacement. Writer independence and third-party model training membership are unknown. Previous benchmarks are reused for comparison. No private samples entered fitting or evaluation.

| Set | V69 exact | V70 exact | V69 correct / wrong proposals | V70 correct / wrong | Logistic correct / wrong |
|---|---:|---:|---:|---:|---:|
| MNIST | 1919 | 1956 | 336 / 0 | 1544 / 12 | 1256 / 1 |
| scikit-learn | 389 | 402 | 21 / 0 | 224 / 13 | 115 / 5 |
| USPS | 453 | 450 | 41 / 1 | 318 / 8 | 226 / 2 |

Fit temperature, isotonic, regularized logistic and quality-conditioned logistic maps on legal V70 calibration predictions only. Compare at a common experimental 0.998 cutoff. Original thresholds remain frozen. The calibration sample was used in V70 threshold setting. USPS is an exploratory transfer check, not release qualification. A simple union withholding conflicting proposals changed no V70 decisions. The oracle choosing between raw V69 and V70 could reach 465 USPS rows. Selecting that oracle is unsolved.

In results.json, coverageCounts gives maximum observed accepted counts at empirical error fractions 0, .001, .005, .01, .02 and .05, keeping score ties together. These retrospective points cannot set deployment thresholds. Full curves in OUT/risk.json contain score, cumulative count and cumulative errors. Brier and log loss condition on legal predicted strings. upper95 is a one-sided binomial bound on wrong proposals under hypothetical independence. Repeated samples limit that assumption.

Reader pairs count correct characters and exact rows. oracle counts rows recoverable by choosing a single top-label reader, then by combining their characters. These restrict choices to normalized classifiers and nine spatially aligned TinyOCR views. Missing emissions stay unknown. Learned models can exceed this restricted oracle via additional raw inputs and lower-ranked classes. Legacy pairs count correct and wrong proposals. Union triples add withheld. The frozen V69 support helper still pads absent emissions with spaces for sequence comparisons. Correcting that feature requires a separately fitted model.

## Test investigation

Seven stale v21 assertions now check the current v22 revision while retaining the diagnostic content checks. Two Node tests initialize self before loading the browser OCR bundle. Three early MC tests assumed reference-first behavior. The current reader always evaluates raw ink, consults a clean blank separately and requires teacher confirmation. The revised tests check that contaminated references are excluded. This suite provides regression evidence only.

## Remaining qualification

Expand independent layout and identity controls, test additional bubble readers and physical frames, isolate blank evidence from skipped tokens in a retrained stack, and measure false awards and denials using independent four-position grading. Keep future evaluation data separate from these development examples.
