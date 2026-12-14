# Scanner V50 physical research preview

This experiment starts from the pinned V49 package d6040678. It changes discovery for portrait student stacks without a supplied blank. The published V49 tree stays pinned. Scoring, key acceptance, student recognition and the previous landscape recovery algorithm are unchanged.

## Method

On feature overflow, retry the marked probe in four overlapping horizontal bands with disjoint ownership. Continue sampling if the first portrait probe fails. An alternate alignment supplies counts only, since grading requires the original coordinate frame.

Compare native 2.4 px/pt proposals with direct PDF regions at 4 px/pt (288 dpi). Higher rendering density cannot restore detail absent from the source scan. For a missing or uncertain mapping, retry the verifier around its original frame. Require a unique accepted identity and a valid Alberta mapping. Test the predicted rings on three to five aligned student pages. Require three witnesses per observed site, including both decimals, and at least 38 of 40 digits. Fit the digit lattice with held-out rows and bounded residuals. Interpolate at most two interior sites. Reject missing edge rows, missing decimal evidence, inconsistent positions, and incomplete layout coverage.

Separate NR footprints before MC clustering. Preserve plausible overlapping rows, conflicting headers and broken number sequences for the existing safeguards. Suppress isolated duplicate numbers only when the same printed identity has a consistent header-backed owner across at least three independent pages. Preserve aggregate MC evidence when NR fails. No partial grades.

## Verification and next physical run

Run node --test scanner-development-tests/scanner-v50.test.mjs and compare the full scanner suite with V49 by failing test name. The synthetic cases exercise proposed grids and MC row observations. A separate PDF.js check used three generated pages, two supplied grid candidates and a missing ring per grid. The fit recovered both grids with 82 witnessed and two inferred sites. These checks do not establish end-to-end performance on physical scans.

Run the clean full-page batch first, then the scratch-heavy batch, then a previously verified cropped control. Compare counts, key mapping, review flags and accepted responses with independent teacher references. Treat any false acceptance, truncated layout or changed control grade as a release blocker. Export aggregate diagnostics even on failure. The v50 section counts sample observations across pages and site votes across grids. mcAccepted counts preliminary clusters before semantic review. Keep secure PDFs and response data out of Git.
