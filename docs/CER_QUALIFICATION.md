# CER1–CER5 / NR-PC final qualification candidate

Candidate shell: d1b1b5999ebbadf28cb19eff. PR 17, base develop 5c538a0b24d0bc694f056d581843ee3888183360.

## Permanent tests

* cer-fixtures.py generates a synthetic photographed 14 MC / 4 NR top-loaded sheet, two WR areas, smaller zero/decimal bubbles, separately posed key and completed sheet. No user content.
* cer-browser.mjs runs in actual mobile-sized Chromium and WebKit, from a fresh blank import with no saved profile seeded. Deterministic initial whole-page worker fault injection leaves two missing NR questions and a shifted NR4. All bounded semantic workers, model assets, ring metrology, UI confirmation, enrollment, answer-key and completed-sheet readers, and IndexedDB are real. The initial whole-page detector's accuracy is NOT qualified by this fault-injection test.
* Rectangle specified via actual coordinate fields; four deliberately approximate actual touchscreen taps with zoom and pan transition; verifies all 18 item IDs and all 168 NR bubble centres/radii against synthetic truth (centre <2 pt and radius error <1.6 pt).
* Failed enrollment must persist the NR4 error, invoke bounded refit, and successfully enroll in the same session. Photographed key must suggest at least 14 exact answers, never wrong suggestions; teacher completes unresolved entries. Completed sheet must score 18/18 with no pending review. Grade and retained PNG must survive reopen.
* Existing Node, AKR, NR-PC, key-registration and corner-repair browser gates remain. New CI matrix runs on PRs to develop; repository branch protection settings were not changed.

## Defects discovered and corrected

1. Refit semantic warning lost the identity of the block being replaced; old mapping blocked recovery. Retain the precise replacement binding and verify warning before offering replacement; preserve other obstacles and locks. Allow canceling an active refit.
2. Two main-digit ring estimates in NR4 fitted glyph details (centre 2.012 pt off and radius 2.237 pt off). Detect radius outliers using robust same-column fit and typical 1–9 ring size, require independent supported outer-ring fit. Exclude zero and decimal rings from ordinary-radius prior; no overlap or automatic grading authorization.
3. WebKit IndexedDB rejected Blob/File serialization when journaling student photo, before recognition. Preserve legacy Blob format when supported; retry only serialization-specific failures using exact ArrayBuffer bytes. Reconstruct Blob for callers, backups and legacy reads. New-format records require compatible reader; older builds may not display/export those particular fallback photos correctly if sharing the same origin database. Do not use development build for real student data. Existing records are not bulk migrated. Quota or duplicate errors are not ignored; durable journal still required before reading.

## Evidence

Run 46296020842 established complete Chromium authoring and 18/18 grade, 17/18 exact key suggestions; WebKit completed geometry and subsequently reproduced capture storage failure in run 46296530161. Universal portable journal candidate passed all four jobs in run 46296847879. Legacy-first fallback version  d7fdc5ee6f55aa0504b111bb51d503a95805df9a: 88/88 Node tests; final exact-shell workflow must pass before merge. Physical iPhone Safari and independent ISTE still outstanding. Desktop WebKit is not native iPhone Safari. No private photos committed. No beta/production deployment authorized.
