# Preview qualification update

Packages B, C and D are now implemented for physical evaluation. The original checkpoint notes below document the baseline. Run node --test scanner-development-tests/scanner-v5*.test.mjs for 41 passing tests. The full suite passes 638 of 650 with the same 12 failures as the clean v53 base. No private assessment has been replayed.

- Check v54.laneProposals, laneRecovered, laneBlocked and mixedWindows on the 17 MC batch. Only interior gaps supported by repeated numbered observations and physical rings qualify. Mixed windows require every observed circle to belong to established structures. Unexplained overlap still blocks.
- Check localSparse, localDrift, localHeld, localSupported, localMatched, extraInk, lostInk, changedPrint and distributedPrint on the scratch-heavy batch. A translation estimated from other print patches may re-sample one contradictory tile under the original correlation gate. Ink differences and distributed contradictions are evidence only. Neither proves the cause.
- Test both portrait batches and the original reference batch. Compare counts, flags and awarded points, and confirm wrong layouts remain blocked. Keep secure inputs local.

# DADE v54 development checkpoint

Resume on development/dade-scanner-v54. Base is the v53 package a66ba5bf62b0dc528dc84e0d57fd3ca19aee60b0. This source checkpoint has no release package. Keep v49 pinned and v53 live. No private scans, diagnostic files or responses belong in Git.

## Implemented and exercised locally

- A. In scanner-key-inspection.js check expected NR key grids before rejecting unresolved extras. Try later expected crops after a failed crop. Validate the complete expected set with independent printed identities and measured geometry. A raw duplicate must match one verified grid at all 40 ordered digit sites and both decimals if supplied. Missing localization, conflicting labels, displaced extras and missing rings still block key import. Existing crop budget and MC pose prerequisite remain.
- E. On failed joint portrait key recovery, scanner-quick-batch-d9jk2.js runs the independent image reader separately for each verified kind when diagnostics are enabled. The expected NR set can be measured even if an extra proposal blocks import. Only counts leave measurePartialKey. No partial answers enter confirmation or grading. Check v54.keyExpectedVerified, keyRawDuplicate, mcItems, mcSingle, mcReview, mcFailed and NR equivalents starting with nr. A single reading is not a correctness check. Existing rejection counters remain under v53.
- Run node --test scanner-development-tests/scanner-v53.test.mjs for 14 focused tests including five new cases. Run node --test --test-concurrency=3 scanner-development-tests/*.test.mjs for the full comparison. Clean base passed 629 of 641. Checkpoint passed 634 of 646 with identical 12 failing test names. No physical rerun or browser qualification yet.

## Next work in order

1. B. The cleaner full-page batch (diagnostics 81) has 17 MC and 2 NR, no WR. Both NR grids validated. MC stopped before key inspection with 63 candidate observations, 28 clusters and 13 stable headers. Start in scanner-full-page-v50.js and scanner-marked-consensus.js. Fit repeated row spacing and option columns across sheets using stable numbered anchors. Require actual observed evidence, reject ambiguous competing layouts and test irregular blocks. Never hardcode the count. A and E alone cannot fix this batch.
2. C and D. In cp29/engine.js and cp29/adapter-d9jk2.js separate local printed-content conflicts from distributed wrong-layout evidence. Evaluate locally supported registration on held-out regions without relaxing grading gates. On the scratch-heavy batch (80), 6 of 8 calibration registrations failed on print evidence alone, five with one contradiction. Do not assume handwriting caused those failures.
3. Recheck 80 on device. V53 found 27 MC and 2 NR on student pages and 108 MC key sites. Three NR key proposals included one incomplete proposal. keyUnlocalized stopped recovery before any crop. Look for independent key measurements and verify extra-grid rejection. Include wrong forms, ambiguous duplicate labels and the original reference batch as controls.
4. After qualification, package a separate v54 from the code commit. Update index.html and build-d9jk2.html in alberta-scanner-test with the first 24 commit characters and regenerate precache.generated.js hashes and release ID. Follow gh-pages scanner-native-preview/VERSIONS.md retention rules, verify the archive before retiring v52, preserve v49 and v53, and run node scanner-native-preview/verify-retention.mjs against the staged tree. Verify the live build and offline operation before requesting physical testing.
