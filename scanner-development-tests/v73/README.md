# V73 handwriting review and sequence experiment

Use Mark by recurring bubbles. After stack confirmation the scanner shows eligible pending NR items with all four original crops, including recovered frames. A suggestion only fills the input. Confirm a full transcription, confirm a blank or skip. No answer is preselected. Exact agreement with the four-position key can earn credit even with multiple bubbles. A verified nonmatching transcription resolves a denial only if the bubble response is also resolved and nonmatching. Held pages and pre-existing credits cannot be changed by this review.

The detailed local CSV records the effective response and teacher decision method. Its diagnostic field includes recovered reader inputs, alternative strips, arbitration candidates, hypothetical effects before teacher review, and NR contrast measurements with control counts. Shareable V73 diagnostics contain aggregate counts only. The new models never grant points. The interface cannot resolve cases with missing crops. Skipped items still require manual review.

## Public benchmark

Three regularized logistic character classifiers use the same 6000 generated MNIST rows and nonsequence features from V69. Native retains CTC character scores. Inherited replaces the aligned token distribution and token confidence with a vector carrying sequence confidence at the decoded symbol. Combined adds that vector alongside native evidence. Existing sequence context remains available in all arms. No missing emission counts as a blank in a strip candidate without independent physical evidence. Scores from different views are correlated. No OCR engine was retrained.

The response model learns to rank the union of valid character-model predictions and aligned whole strips on 1000 validation rows, using character support and separate view-family features. It has no key or bubble input. Rank scores are uncalibrated. Data partitions are reused public benchmarks. The rank comparison excludes invalid and blank controls and is exploratory. Results are exact complete rows, with candidate ranking evaluated separately.

| Source | Rows | Native | Inherited | Combined | Ranked vs combined on legal rows |
|---|---:|---:|---:|---:|---:|
| MNIST | 2000 | 1930 | 1927 | 1928 | 1601 vs 1600 of 1658 |
| scikit-learn | 512 | 385 | 382 | 379 | 322 vs 318 of 436 |
| USPS A | 512 | 448 | 448 | 448 | 379 vs 378 of 435 |
| USPS B | 1000 | 939 | 936 | 938 | 775 vs 775 of 826 |

No consistent incremental gain from inherited scores. Keep whole-strip alternatives inspectable. Candidate ranking fixed seven legal rows and broke one across these four development sets. This does not establish a release threshold.

## Reproduction

Use public caches from V70 through V71B and export OUT. From scanner-development-tests run

    python v73/experiment.py
    node v73/replay.mjs
    python v73/rank.py

The replay checks Python against JS on 5024 generated rows including validation. For a Chromium smoke test serve alberta-scanner-test at 127.0.0.1 port 8321. From that directory with Playwright and @sparticuz/chromium available run the following.

    node ../scanner-development-tests/v73/browser.cjs

The test installs the local shell, goes offline, verifies 100 rows and exercises teacher confirmation and skipping. The crops and test grading scenario are synthetic. No private images, responses or diagnostic exports belong in the repository.
