# Scree Mark integration audit before V83.8

**Decision — keep V83.7 live.** This branch is a comparison candidate. It changes no database schema, reader selection, grading rule, scoring model, worker asset or deployment. It has no new recognition engine. Do not use the unchanged V83.7 service worker cache identity for a future release.

Baseline development 5602f0af60a661a8a250e1d3cb8c794247d02343, Pages 54cea6327c78f40314c6cfb524608600949abeec. Design references are STOCKTAKE79.md, V80.md, V81.md and scanner-development-tests/V62.md. This is an engineering self-audit. All new fixtures are synthetic.

## Findings

1. **High. Text rejection could be bypassed.** In unified80.prepare a large stack supplied filtered geometry to recurring but raw key contours to discover. Small stacks skipped contextual preparation. profile81.createProfile also discovered raw contours. unified80.locate attempted raw registration first and its pooled retry used raw contours. A row of four crowded round shapes added an MC block, sufficient to stop a correct paper with a region count mismatch. The direct path also ignored an available OCR hint. An isolated circle around a letter on the raw overlay does not prove it became a question.
2. **High. Recovery could undo a rejection.** Feeding only filtered points to a missing-site verifier allows a rejected contour to be rediscovered by its rim. The new negative control demonstrates this with a high-support grid. V83.7 also duplicated median displacement estimation and site verification for filled NR positions.
3. **Medium. Diagnostics and registration differed.** held83.analyse ran a separate raw discovery and could label a structurally familiar unknown revision as registered. The actual submission reader rejects unsupported revisions. Earlier diagnostic cropping limited visibility without changing recognition.
4. **Residual authorization issue.** index.html movePaper asks for destination confirmation and shows page images but omits result.evidence. Replacement includes evidence. Reread asks for inspection of held pages and Check results. Batch uses approvedPage, inspection and exclusions. Inspect these differences before claiming uniform per-page authorization. No automatic grade change was demonstrated by this finding.

## Route inventory and experiment

| Entry | V83.7 route | Candidate treatment |
|---|---|---|
| Standard 76 | batch76 with contextualPage, classifySites, reconciliation, register and offset | Frozen control |
| Printed 77 | printed77 with its own dominant grid and print reader | Frozen control |
| Regional 78 | regionalBatch and registerStudent, raw discovery | Retain the legacy discovery contract. The NR verifier is shared, so legacy NR recovery needs physical comparison too |
| Unified 80 and stack 81 | regionalBatch with prepare and locate, V81 sample filtering and refinement | Pass V62 usable sites to discovery. Check the key and first sampled sheet with bounded local OCR, including small stacks. Preserve the minimum of three observations for recurring geometry |
| Key, blank and attached profile 81 | createProfile, synthetic stability probe | Contextual discovery on real inputs. Preserve hints. Synthetic probes still test raw geometric stability only and never supply training evidence |
| Add, photo, replace, move and reread | profile81.additionalPage dispatches by saved revision. Photo correction is upstream of registration | V80 and V81 apply classifySites with available hints before direct and pooled matching. Hints require adjacent ink. Old profiles without hints still use geometric context. No wholesale OCR of each student |
| Held diagnostics | held83.analyse | Use the same classified candidates for initial discovery and registration, report exclusion count, refuse unknown revisions. Raw candidate count is separate from accepted sites |
| Grades and review | regional read, printed pick, existing handwriting and provisional decisions, supervised corrections | No changes. Recovered geometry still requires inspection. Name evidence cannot authorize a paper |

The experiment moves verifiedSites into regions78 and re-exports it through unified80. Both pooled and NR recovery use that verifier. A unique anchored decimal pair, at least 38 of 42 positions and strong local ink remain NR-specific constraints. Rejected contours are retained as exclusion evidence for projection, including offset recovery. No rejected contour is supplied to discovery as a raw fallback. This changes neighbourhood tolerances for the NR case. Physical sensitivity remains unmeasured.

## Evidence

| Check | Baseline | Candidate |
|---|---|---|
| Original Node suite | 110 passed | 110 passed |
| New integration controls | 6 failed | 6 passed |
| Original Chromium workflow and comparison invocations | 11 passed | 11 passed |
| New offline model check | Not run | One ambiguous crop processed by the existing worker, zero rejected, zero unavailable |
| New student-only heading-like PDF | Not run | 13 of 13 scores correct initially and after offline retry, one submission, no pending review |

The six controls cover direct registration and replay, hint use with local evidence, one-sheet and three-sheet key discovery, rejection during projection and unknown revision replay. They exercise the actual frozen sibling modules. Earlier scanner test files also import the historical alberta-scanner-test tree, so their passing alone cannot qualify Desk integration.

compare79 printed identical summaries in both runs. For each of 80 and 81, three families × 39 decisions = 117 correct decisions per reader, zero wrong, all three missing-column controls held. Each reader also passed damaged-page approval and denial. The older 76 and 77 controls retain their documented stops on unsupported families. The two runs reuse the same synthetic fixtures, so totals should not be combined as independent observations.

The V82 browser workflow created a backup, restored it in Desk, checked the key and teacher override, compared PDF bytes after offline rereading, and checked repeated submission and review counts. Other workflows covered version move and restore, mixed layouts, manual recovery, mobile overflow, photographs with a simulated camera, grading settings and offline use. Browser checks used Chromium, including narrow viewports. They did not exercise Safari hardware.

## Reproduce

From scanner-native-preview/desk with the frozen v73 and desk82 siblings installed, use Node, Python with Playwright and ReportLab, and set CHROME to the local Chromium executable. Run local HTTP servers for the parent directory on ports 8765 and 8782. Use a fresh browser context for each run.

    node --test *.test.mjs ../../scanner-development-tests/scanner-v[67]*.test.mjs
    python compare79.py
    for t in smoke smoke78 smoke81 smoke82 smoke83 smoke83-reprocess smoke-layout smoke-mc smoke-nr smoke-context83; do python "$t.py" || exit 1; done
    V80=1 python smoke78.py

For baseline comparison run the same original suite without smoke-context83, then copy only integration83.test.mjs to the baseline desk and run it separately. The candidate comparison used alternate loopback ports for concurrent runs.

## Release gates still open

- Compare on independent physical sheets on device. Record false holds and false accepts for real headings, tightly printed grids, damaged rings, name strips, score strips and mixed pages. Distinguish genuine marks next to handwriting from rejected text. The checks above cannot establish the cause of an individual classroom hold or how many will clear.
- Verify the saved-profile path on iPhone Safari including offline model startup, memory, cancellation and source preservation. Check profiles with absent or stale hints. Keep per-page failure reasons separate from response review.
- Exercise recovered version moves and identical-layout wrong versions with explicit evidence before authorization. Verify diagnostic parity for fallback registration and exclusions. Keep the specialized controls available until those gates pass.
