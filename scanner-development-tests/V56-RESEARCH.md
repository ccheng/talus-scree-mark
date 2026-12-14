# V56 scanner research

Base 8accd7b6afd8ece7a992200c874845a14a3a79ca. No production grading change. The preview package runs a separate layout trial for portrait scans in research mode, before ordinary profile discovery. It uses up to five grayscale rasters with a combined 16 MiB limit, releases them after the trial, and returns allowlisted counts under v56. No recovered positions, labels or responses enter the operational pipeline. A complete trial means MC consensus only.

## Reproduce

Run node scanner-development-tests/v56-benchmark.mjs with the dependencies in V55-RESEARCH.md. Each output line corresponds to one four-sheet case in v56-results.jsonl. Run node --test scanner-development-tests/scanner-v56.test.mjs for controls. The full suite passed 656 of 668 with identical failure names to the clean v54 package (638 of 650).

## Experiment

Native MC extraction is followed by direct checks of missing outlines on plausible header rows and independent alignment. The before and after comparison shares those steps. The only intervention between the two is assigning matching unlabelled rows to raster-supported NR panels. No supplied exclusion or expected count enters discovery. The same generator is used throughout. The two 17-row single-grid cases reuse v55. The additional cases change the count, location, panel count or interior print. These are exploratory fixtures, not a final holdout.

Four compatible row observations including both endpoints can propose a ten-row grid. Each supporting sheet needs all 40 digit positions and the two inner decimal sites. At least three distinct aligned pages must support it. The check rejects extra outer decimals, adjacent extensions, contradictory labels or headers, and overlapping hypotheses. Only matching rows are removed from the experimental copy. A geometric panel does not establish NR question identity or a valid document.

The two original cases went from ten pending clusters to zero. The shifted 13-row case went from ten to zero, the 21-row pair from twenty to zero, and the 17/27 printed-digit cases each from ten to zero. The MC-only control remained at zero. All seven recovered the expected MC layout. Across 129 distinct row instances in reconstructed layouts, 129 × 4 options = 516 coordinates within one point. Maximum error 0.318 points rounded up.

The basic bubble reader evaluated 129 × 4 sheets = 516 MC responses, a separate denominator. It matched 474 including blanks, flagged all 28 double marks, and referred 14 others. No automatically resolved mismatch was observed. The study did not test NR transcription, handwriting, the full key workflow, or grading. No student data was used.

## Limits and next work

The first check misclassified square and solid grids. Diagonal background checks and a minimum of 30 light interiors corrected these controls. Requiring eight native rows failed on printed digits. Four seed rows now suffice while retaining all 42 pixel checks. These controls were used during development. Independently qualify with different fonts, scanner distortion, partial crops, conflicting page versions, genuine MC headers and similar unrelated grids. An identical unlabelled lattice can be visually indistinguishable. Do not authorize grading from this trial. Next isolate registration versus document identity using controlled localized and distributed print changes. Keep v49 and v53 pinned and preserve v54 pending physical evaluation.
