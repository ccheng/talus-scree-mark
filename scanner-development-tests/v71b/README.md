# V71B scanner and response arbitration

This branch contains scanner development tests only. V69 remains the deployed baseline. No answer keys, student scans or private diagnostics were used.

## Registration and bubble measurement

Run `node v71b/benchmark.mjs` from scanner-development-tests with @napi-rs/canvas 0.1.100. See [forms.json](forms.json) for individual scenarios. Each layout uses five donor pages to discover the template. The three new layouts contain 13, 22 or 31 MC rows and two printed NR panels. Target pages include changes in horizontal and vertical position, small rotations, a paper gradient, light ink, partial fills, blanks, multiple marks, repeated digits and decimals.

| Registration path | Aligned pages of 24 |
|---|---:|
| Existing fit | 15 |
| With V71A translation | 18 |
| With V71B offset clustering | 24 |

The new fallback clusters similar displacement vectors before invoking the existing registration checks. Each block must retain local observations. The target generator uses rounded transformed centres, so this primarily exercises centre displacement. It does not simulate optical blur or full raster rotation.

All 18 matching version controls passed. Three conflicting codes and three missing codes were withheld separately. These are artificial printed bits in a fixed region relative to the first question. This demonstrates how independent version evidence can be checked where it exists. Real forms without version evidence still require confirmation. The test suite separately exercises competing alignments and extra lanes.

On 18 matching pages, both readers use the same recovered geometry. MC correct includes correct blank and multiple classifications. NR requires all four slots. The contrast probe measures darkness relative to local paper and estimates NR print from same-symbol controls.

| Reader | MC correct / wrong / withheld | NR correct / wrong / withheld |
|---|---|---|
| Existing after registration | 160 / 177 / 59 | 12 / 24 / 0 |
| Contrast probe | 337 / 0 / 59 | 30 / 0 / 6 |

Exact coordinates gave the same probe counts. All probe abstentions came from partial-fill pages. Printed digits share a single font. Real erasures, mixed scanner settings, uncommon layouts and the complete grading workflow still require qualification. These are development results and cannot justify promotion.

## Handwriting method

Reproduce V70 first, keeping its local heads and the same environment. In alberta-scanner-test/src run

    T=../../scanner-development-tests
    curl -fL https://www.csie.ntu.edu.tw/~cjlin/libsvmtools/datasets/multiclass/usps.bz2 -o "$OUT/usps.bz2"
    sh "$T/v71b/generate.sh"
    python "$T/v71b/check.py"
    python "$T/v71b/stack.py"

The public USPS training archive is different from the V71A test archive. The generator draws from zero-based ranges 0–2999 for fitting 600 rows, 3000–4499 for calibration on 400 and 4500–7290 for 1000 evaluation rows. Each partition can reuse digits. Writer independence and earlier model exposure are unknown.

V69 and V70 character predictions remain frozen. Separate regularized logistic heads estimate reliability using sequence support, character scores, margins, the competing reader's support and physical uncertainty. Only complete legal candidates participate. Single uses V70 with V69 evidence. Hybrid can select either complete candidate. Padded counts missing emissions as spaces. Strict requires the same slot to have independent physical blank evidence before crediting sequence agreement. This affects the new response estimators only. Legacy inputs to frozen readers are unchanged.

In [stack.json](stack.json) the first three counts are correct, wrong and withheld. The fourth value is an illustrative one-sided 95% upper binomial bound on error among accepted rows under independence. The 95, 99 and 998 entries use fixed 0.95, 0.99 and 0.998 cutoffs. The cal entry uses the pre-existing conservative calibration rule as a comparator. Loss is conditional on a legal candidate. No qualification result sets an operational cutoff.

## Interpretation

Of 1000 evaluation rows, V69 transcribed 938 exactly and V70 transcribed 946. At least one was correct on 959. These counts include invalid controls. At original cutoffs V69 proposed 133 correctly with zero wrong, while V70 proposed 720 correctly with 12 wrong.

| Row model | Calibration cutoff correct / wrong / held | Fixed 0.99 correct / wrong / held |
|---|---|---|
| Padded single | 218 / 1 / 781 | 199 / 0 / 801 |
| Padded hybrid | 223 / 0 / 777 | 290 / 0 / 710 |
| Strict single | 172 / 1 / 827 | 175 / 1 / 824 |
| Strict hybrid | 157 / 0 / 843 | 272 / 1 / 727 |

Both hybrids switched seven differing candidates and gained three correct legal transcriptions over the single candidate. Strict blank support did not improve calibration on this sample. Keep missing emissions distinct in future models and compare alternatives on new data. Even zero errors in 223 proposals permits an illustrative upper bound of about 1.33%. No configuration is released.
