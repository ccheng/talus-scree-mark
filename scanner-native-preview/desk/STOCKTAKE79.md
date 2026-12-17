# V79 recognition stocktake

Audited Desk source 92d5e06e and its frozen V73 dependency. Research only. No new runtime, assessment migration or preview deployment.

## Decision

Keep Standard as default. V78 demonstrated clean mixed layouts. It has yet to demonstrate the missing-site recovery and key/student geometry flexibility of Standard. Retain V77 as a printed-grid control until its score, name and single-sheet behavior has been reproduced. Keep photo capture separate at the input boundary. No path is cleared for removal.

## Operational trace

The Desk entry point is index.html scan(). It selects a batch implementation once per assessment, including every page position. Version assignment and replacement each independently dispatch by saved profile revision. An old revision cannot safely be interpreted as a new layout. All paths use mapped PDF page numbers, local rendering, key confirmation and approvedPage. An excluded or failed page must remain held through the Desk conversion to cells.

| Stage | Standard, batch76.js | Printed, printed77.js | Automatic, regions78.js |
|---|---|---|---|
| Structure | Contextual filtering, numberedLayout, recurring pool from up to 17 pages of at least three, reconcile key and student | Per-raster dominant radius and pitch, 27-position name, four choices, score rows, decimal and digit grid | Per-run pitch, columns, 26/27 name, four/five choices, NR panels and score rows. MC method from interior ink. Teacher exclusions |
| Placement | register with held-out affine checks and projection, recover by offset consensus with local support | matches checks count and distance within 0.95 key pitch for MC, NR and WR. No affine fit or name check | align matches blocks independently rediscovered on each page. Fit up to 256 anchors then check every pair. Small layouts use translation with inspection |
| Identity | Peer print plus confirmation. Recovered registration requires inspection | Inconclusive, teacher confirmation | Peer print plus confirmation, short-layout hold |
| Measurement | scanner-collective.js measure, readMc, pencil controls, NR aperture and spatial recovery | pick uses the larger aperture and fixed thresholds | measure on empty MC and NR, pick on printed MC, assess for scores and images |
| Handwriting | writingReader then review73 | Manual NR crop review only | writingReader then review73. Rotated TinyOCR names separate |
| Saved geometry | layout, dimensions, hints and peer windows | layout only | blocks, reader overrides, skipped rows, name settings and peer windows |

V78 classification currently relies on key ink and student consistency checks. It does not verify the text of column headers, letters or question numbers. A 27-site name row assumes a leading space. A detached score site assumes a half mark. These are conventions to confirm. Name strips use estimated offsets and a teacher-selected side and rotation. Matching bubble geometry cannot establish test version.

### What can change a mark

- batch76.provisional and grading.gradeScan are shared by all three. A complete matching bubble answer can earn credit. A complete independently verified handwritten match can rescue it. The automated path conservatively leaves nonmatching NR for review even with two nonmatches. applyReview can settle a verified nonmatch when the bubbles are resolved. Preserve decimal and blank positions. Never assemble a response across modalities.
- scanner-collective-writing.js readerCore uses independentHand, stableHand and wholeHand. Compatible CNN poses and TinyOCR evidence can verify a word. Later sequence, HOG, stacked, character and specialist comparisons attach evidence. review73 offers candidate strings for teacher confirmation. A candidate or potential-credit count alone cannot set a mark. Name OCR does not verify identity.
- In Standard the offset recovery in scanner-probes-v71 affects registration. Its contrast reader feeds diagnostics. Additional-page paths do not replay the entire batch review. Compare replacements independently.
- Legacy quick-view-d9jk2 can call frozen scanner-collective-batch or markTwoPdfs in scanner-quick-batch-d9jk2. The Desk uses its adapted batch76. Older full-page, marked-consensus, reference, aperture and CP29 implementations remain in the source tree. Import reachability alone does not establish scoring authority. In particular V77 imports batch76 helpers without calling its handwriting pipeline. batch75 is outside current Desk dispatch. No dead-code deletion is warranted from this inventory.

## Camera and image inputs

In frozen src, main.js wires camera.js createCamera and image.js importWorkingImage into the working image view. The live stream requests a rear-facing camera, takes a bounded frame and stops stale tracks. Image input checks encoded files and dimensions and caps the working edge at 2400 pixels. recognition-view.js supports corner proposals, profiles and worker processing. omr-worker.js distinguishes reference (omr.js and registration.js), markerless profile (profile-omr.js and markerless-registration.js), blank discovery, retry and CPAS comparison. Candidate mode also has a CP29 request path. The legacy grading view observes its own result type.

Reuse capture lifecycle, file validation, orientation handling and projective math after browser checks. Adapt corner editing, partial-registration authorization and profile coordinates. Do not route a camera frame through PDF rendering or assume a legacy profile is a Desk layout. Use source-to-canonical and inverse maps to return to original pixels. Preserve glare, blur, clipping and local residual evidence for retake decisions. Existing tests establish late stream cleanup and synthetic projective round trips only. Camera hardware, iOS permissions, EXIF, perspective estimation and real photo marking remain unqualified.

## Reproduction and results

Follow README for the frozen sibling and Chromium setup. From the Desk directory run

    python inventory79.py > /tmp/modules79.csv
    node --test *.test.mjs ../../scanner-development-tests/scanner-v[67]*.test.mjs
    python -m http.server 8765 --bind 127.0.0.1 --directory ..

In another terminal in the same directory with CHROME set run

    python compare79.py
    python smoke.py
    python smoke78.py

The inventory enumerates local JS modules, named declaration exports and literal dependency reachability from three batch roots, legacy main and frozen quick view. It omits computed imports, HTML dispatch and runtime branch selection. A dash means untraced. Inspect callers before retiring anything.

82 Node tests passed. Both browser workflow suites passed, including existing version management, replacement, offline use and the mixed multipage case. compare79 uses the same generated PDF bytes for every reader within a family. Three valid sheets each contain 12 MC and one NR. The fourth loses a column. One valid sheet matches the key and two change every MC. Each completed cell below has 39 exact transcriptions, 39 correct mark decisions, zero pending, zero incorrect and the fourth page held.

| Synthetic PDF | V76 | V77 | V78 |
|---|---|---|---|
| Empty, wide spacing | 39/39 | Incomplete layout | 39/39 |
| Printed, compact | Key mismatch | 39/39 | 39/39 |
| Both styles | Key mismatch | Incomplete layout | 39/39 |

The harness checks observed key text against the manifest before supplying confirmation. A stop describes that test boundary, not necessarily an application veto. Wrong-layout holds are measured only for completed runs. No manual correction, no handwriting ground truth, no random population, no physical qualification. These synthetic cases vary spacing and print together. The mixed case repeats the same NR. Do not infer a classroom error rate or attribute performance solely to letters.

## Proposed common contracts for later review

| Record | Required semantics |
|---|---|
| Page | source ID, page position, modality, raster dimensions, scale, source-to-page and inverse transforms, quality flags, real or synthetic parent |
| Layout | version, page, region ID, ordered stable item and slot IDs, symbol alphabet, sites, local pitch, reader choice and explicit exclusions. Separate key and student geometry linked by item ID |
| Pose | transform, held-out support, regional residuals, site provenance measured, projected and verified, or unsupported. Unsupported sites cannot silently become blanks |
| Observation | channel, raw evidence, slot state including unknown and blank, complete candidate, method, uncertainty and reasons. No key input during transcription |
| Authorization | version evidence, held pages, inspection and exclusions, teacher confirmation, audit trail. Never infer authorization from a successful fit |
| Decision | immutable raw response, verified transcription, key comparison, points or pending, provenance and replacement lineage |

## Migration gates

1. Freeze these controls. Add a common observation adapter in shadow mode first. Compare item order, exact raw values, reasons, grades, holds, exports and replacement lineage. Preserve every identified baseline case and permit no new false credit, denial or unauthorized grade.
2. Share the duplicated key observation, confirmation, saved-profile dispatch and result conversion only after parity. Exercise wrong versions with identical geometry, exclusions, overrides and repeated section numbering. Route both initial and later submissions through the same authorization rules.
3. Integrate regional discovery with the recurring pool and offset recovery. Require sparse, missing-terminal-row, damaged-ring, distinct key geometry, multiple NR, name, WR and single-sheet controls before retiring either specialized route. Track acquisition losses separately from abstention.
4. Compare on independent physical batches locally, including Safari, speed and memory. Require agreed classroom error tolerance and coverage at least equal to the applicable baseline at that tolerance. Keep frozen fallbacks until verified. Do not train on private evaluation material.

All migration, augmentation, photo integration and UI changes remain deferred.
