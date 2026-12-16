# Scree Mark assessment desk

Development preview. The stable preview directory is scanner-native-preview/desk/. The frozen scanner sibling is scanner-native-preview/v73/ (cd7bd71671cdd47afe878712). Preserve that dependency during release cleanup. No V73 scanner files change.

For local development from the repository root, link the frozen scanner and serve locally.

    ln -s ../alberta-scanner-test scanner-native-preview/v73
    python -m http.server 8765 --directory scanner-native-preview --bind 127.0.0.1

Open http://localhost:8765/desk/ and run python scanner-native-preview/desk/smoke.py with Playwright, Chromium and ReportLab installed. The optional CHROME variable specifies a browser binary.

## Scope

The fictional 16-paper sample uses a small glyph sheet from the public MNIST test set and constructed responses. It tests the interaction. No accuracy estimates should be inferred from these data. The separate synthetic PDF test uses V61 raster geometry and exercises the V73 recurring scanner.

Use de-identified inputs only. Each page position needs a key PDF and its own stack of three or more student pages in matching order. Verify the order before importing. Equal counts alone cannot establish identity. Confirm independently recovered keys and review each stack. An interruption inside a stack requires rerunning that stack. Completed stacks and their source PDFs persist in IndexedDB. The desk and V73 assets cache separately. The sample can run temporarily without storage. Browser data may be evicted. Keep local backups secure as they contain unencrypted scans and marks. Use one tab at a time.

Each item contributes one point to one reporting column. Setup supports arbitrary groups and manual module, outcome and level assignment. The Talus importer applies section titles and levels to an already recognized assessment after checking single-choice and NR keys in type order. It does not authorize a form or resolve multiple versions within one stack. Verify question order, especially where keys repeat.

Papers allows selecting opposite corners of a name line and inspecting local TinyOCR suggestions. Check every name. Roster paste assumes paper order. Confirmed names do not establish form identity. An excluded page cannot receive a grade. Pending marks export as empty cells. Use Raw when copying to a numeric spreadsheet.

## Remaining qualification

Physical multi-page assessment trials, iOS Safari offline and storage stress, interleaved stacks, independent page pairing, roster matching, weighted items and multiple-version workflows remain open. Repeat the browser test on each release. Test a backup restore before relying on local persistence.
