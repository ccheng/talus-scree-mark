# HSF-OMR local comparison — 2026-12-30

Research only. No repository writes or deployment. Executed actual JavaScript imports (Node v24.24.0), not reimplemented controls. Local desk83/recognition15.js and e19/recognition15.js are identical except for the appended readPrintedGroups adapter; omr-state.js identical. V84.3e.19 recognition15.js blob e85c2a7682f89b3bb23c3ea258de94fef2b1d557 and name-bubbles84.js blob b9fa0255408292a9c0f7c9bdb3118ebbb815c1e0. No fresh remote verification of full dependency tree performed.

## Reproduction
Use existing scratch directory layout, e19/, desk83/, v73/, upload/, private/; copy these harness scripts to hsf-retry/harness/.
```
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 python benchmark8.py ../../upload
node actual-controls.mjs
OPENBLAS_NUM_THREADS=1 python analyze.py
node physical.mjs
OPENBLAS_NUM_THREADS=1 python sensitivity_once.py
```
The originals' SHA256 values are in results.json. Python 1.8.0 scikit-learn. The benchmark regenerates 240 train, 96 validation, 288 evaluation rows; sources separated by screenshot. Labels and marks synthetic. Quantized 21x21 patches shared by all methods; controls use 38-pixel spacing, radius 11.6, assumed registered geometry, padded white backgrounds. All 96 rows per width pooled or groups of 16 per original screenshot row. This is not full-page scanning or MC/NR grading evaluation. V83Printed is the complete frozen printed-symbol group mechanism via alphabet adapter (binary sampling, adaptive same-symbol controls, spatial and uncertainty qualification). V83NativeMC is exploratory only and NOT comparable: letters randomized by the generator violate the fixed-symbol MC layout assumption. No native NR claim. HSF has no geometry validation; check it separately in future. Multiple is category only, not proof of correct mark set. V84 name interface represents multiple as hold. For fair name comparisons omit rows in which synthetic marks target the explicit blank symbol, leaving 94/96 rows of width 27. Uncertain scenarios deliberately require review (no physical human labels). Blank row score from physical screenshots uses local stored measured geometry for JS and approximate centers for HSF; IMG_1888 supplied training backgrounds; IMG_1890 supplied held-out evaluation backgrounds. Neither is an independent physical marked-sheet test.

## Main results (27 choices, 94 rows)
| reader | correct blank/single | multiple | hold | unsafe |
|---|---:|---:|---:|---:|
| V83 printed |20|12|62|0|
| V84.3e.19 name |30|0|64|0|
| HSF scores .50 |35|12|44|3|
| HSF skip .50 |35|12|45|2|
| HSF scores .95 retrospective |9|3|82|0|
| HSF skip .95 retrospective |33|12|49|0|

Threshold 0.5 chosen on validation; 0.8 and 0.9 retrospectively eliminated unsafe decisions on this same evaluation in both models while retaining 35 blank/single and 12 multiple. These are exploratory, never qualified operating points. At .95 skip retained 10/12 blanks and scores 9/12. Unmodified screenshots V83 blank 2/7 and 2/6; V84 blank 7/7 and 6/6; HSF both 7/7 and 6/6 at .5. Synthetic pooled blanks: V83 0/12, V84 10/12, HSF 12/12. Source-cohort V84 11/12. Unsafe skip results at .5 are tiny mark and erasure; see aggregate.json for counts by condition. Conditions: 0 blank, 1 filled, 2 partial, 3 faint, 4 tiny, 5 multiple, 6 thin stroke, 7 erasure. HSF research must proceed on independent withheld physical forms with human annotations, test actual MC and NR native layouts separately, and lock decision thresholds before evaluation. No release recommendation.

Privacy: this distribution excludes screenshot pixels, generated raster JSON, row-level predictions, trained models and private geometry. The source code needs separately held private inputs. Aggregate counts only.