# Scree Mark assessment desk

Development preview. The stable preview directory is scanner-native-preview/desk/. The frozen scanner sibling is scanner-native-preview/v73/ (cd7bd71671cdd47afe878712). Preserve that dependency during release cleanup. No V73 scanner files change.

For local development from the repository root, link the frozen scanner and serve locally.

    ln -s ../alberta-scanner-test scanner-native-preview/v73
    python -m http.server 8765 --directory scanner-native-preview --bind 127.0.0.1

Open http://localhost:8765/desk/ and run python scanner-native-preview/desk/smoke.py with Playwright, Chromium and ReportLab installed. The optional CHROME variable specifies a browser binary.

## Scope

The fictional 16-paper sample uses a small glyph sheet from the public MNIST test set and constructed responses. It tests the interaction. No accuracy estimates should be inferred from these data. The separate synthetic PDF test uses V61 raster geometry and exercises the V73 recurring scanner.

Use de-identified inputs only. Use separate stacks in matching student order, or one multipage key plus one combined student PDF. Choose consecutive papers or all first pages followed by all second pages. At least three submissions are required. Verify the order before importing. Equal counts alone cannot establish identity. Confirm independently recovered keys and review each stack. An interruption inside a stack requires rerunning that stack. Completed stacks and their source PDFs persist in IndexedDB. The desk and V73 assets cache separately. The sample can run temporarily without storage. Browser data may be evicted. Keep local backups secure as they contain unencrypted scans and marks. Use one tab at a time.

Each item contributes one point to one reporting column. Setup supports arbitrary groups and manual module, outcome and level assignment. The Talus importer applies section titles and levels to an already recognized assessment after checking single-choice and NR keys in type order. It does not authorize a form or resolve multiple versions within one stack. Verify question order, especially where keys repeat.

Papers allows selecting opposite corners of a name line and inspecting local TinyOCR suggestions. Check every name. Roster matching supports pasted names in arbitrary order, with explicit confirmation. Paper order remains optional. Confirmed names do not establish form identity. An excluded page cannot receive a grade. Pending marks export as empty cells. Use Raw when copying to a numeric spreadsheet.

## Remaining qualification

Physical multi-page assessment trials, iOS Safari offline and storage stress, physical pairing and roster accuracy, weighted items and multiple-version workflows remain open. Repeat the browser test on each release. Test a backup restore before relying on local persistence.


## V75 pairing

Combined imports retain original PDF bytes. The local batch75.js module adapts the frozen V73 collective scanner to render a selected key page and a permutation of stack pages. The map must use every page exactly once. Inspect thumbnails and swap pages by editing a PDF number before marking. An incomplete group blocks import. A missing page offset by an extra sheet may pass the count check. Confirm groups visually.

For repeated names or IDs, select Read names before marking. Choose the same region across all pages. Suggest by name or ID proposes only closed cycles of mutually unique matches. Names use normalized character edit similarity with a minimum of 0.80 and a 0.12 margin in both directions. Digit-bearing strings require exact normalized matches. These are heuristic suggestions. Confirm before grading. The test simulates swapped OCR evidence separately from exercising actual crop acquisition.

The roster accepts one name per line. Review suggestions and correct them before confirmation. Duplicate assignments are blocked in suggestion mode. No student directory or cloud service is queried.

## V76 assessment versions and corrections

V74 and V75 workspaces open as version A without a database reset. Use Add version for a new key and its own stack. Each version retains its own template, PDFs, decisions and corrections. Manage provides shared roster, storage usage, archive and copy-by-position setup. Use Setup to remap shuffled questions or verify each generated Talus manifest against its own key. Matching module, outcome, level and type define shared columns. Aligned responses use stable Talus master and slot IDs where supplied. Responses retain printed choice labels. Missing categories stay empty. Review duplicate identities before exporting.

Select a student in Papers or Results to replace pages or whole submissions. Verify the paper and version in the comparison before accepting. Add submission uses the same saved profile. Registration failures or contradictory printed evidence block the proposal. Inconclusive print requires the teacher to verify the version. A changed version reruns acquisition and grading for the destination, preserving the old record in removed papers. Restore previous reverts one scan replacement. Retained sources and history use storage until the assessment is deleted. Backups include all versions and original and replacement PDFs, unencrypted. Use a single tab, wait for Saved here and keep a backup. New backups may require V76 or later.

The new batch76.js adapter stores versioned layout, filter hints, dimensions and approved reference print windows alongside keys. Single submissions reuse registration, page-specific ink calibration and existing handwriting readers. Older assessments without this saved evidence retain their results but cannot yet acquire a new individual paper. Do not discard V73 or batch75.js during deployment cleanup.

## Next research queue

1. One key plus one student without a prior profile. Compare the previous markTwoPdfs and optional blank/profile paths with a teacher-confirmed key/student layout. Synthetic copies may serve as perturbation checks only. Never count copies toward independent peer evidence, identity or held-out qualification.
2. Reconnect camera and JPEG/PNG capture, including perspective correction and saved profile review. See frozen capture-panel and legacy classroom flow. Test glare, partial edges, skew and retakes on device.
3. Qualify physical late papers, rescans, version switches, duplicate identities and iOS storage pressure before production. Include fallback profile creation from older saved sources.

## V78 automatic regions preview

Select Automatic regions for matching-layout key and student PDFs. Standard recurring V76 and printed V77 remain available. Automatic mode discovers each key page independently. It uses local pitch, bubble runs, two middle decimal sites over ten rows, repeated interior ink and separate half-score sites. It supports 4–5 MC options, 26/27-position alphabet rows (optional leading space), four-slot NR and teacher scores. Numbering follows detected columns and rows. It does not OCR printed question IDs. The desk retains its eight-page setup limit and the underlying circle detector rejects over 1,800 candidates per page.

Compare the key overlay to the entire original before accepting. Check both MC methods, exclude unused rows explicitly, and check side and rotation for vertical names. OCR uses an estimated strip next to the alphabet. Both name readings need teacher verification. Cancel if a required region is missing. A short layout requires individual inspection. Registration uses a held-out affine fit for larger layouts and checks every matched site. Failed layouts stay held. Same geometry cannot establish test version. Verify the version yourself.

This is experimental. Every page must yield matching blocks. There is no cross-page reconstruction of missing rows here. Ink-based classification does not identify the actual letters. Keep using Standard for established recurring scans, particularly when the key and student geometry differ.

Run node --test printed77.test.mjs regions78.test.mjs in this folder. Run smoke78.py with the same server and browser environment as smoke.py for an independently generated mixed two-page key and interleaved stack, excluded rows, one incorrect response, name rotation, offline reload and replacement. No private assessment material is needed.
