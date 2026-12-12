# v37 — guarded key arbitration and local ink inspection

Base v36: fb999811, packaged 427cb244b7d3999faa6af787e4e33aec359d5797. Implementation: 85072cda5402d19fd864a9ed1e7d0c1c1b01d19e.

- Share the verified handwriting asset loader across the key and student paths. Verify both SHA-256 hashes, length and finite weights; explicit key load-stage diagnostics. Actual repository model bytes independently hash-checked and shared loader/classifier executed on two synthetic rasters using a SHA-256 shim in an extracted-source JS harness. Browser fetch/cache behavior remains to be tested.
- Add a second frozen key shadow policy; the v35/v36 baseline remains. Only a localized control multiple-mark warning can be arbitrated: all selected sites high-ink, all competing filled sites known unfilled by leading mask and measured low-ink, all extra flagged sites accounted for, no conflict, full geometry, all four Tiny OCR readings agree, CNN/row vetoes retained. Unknown, high-ink or unlocalized rivals remain review. Never changes teacher key confirmation.
- Opt-in Advanced: local writing-box inspection shows up to 48 rejected preliminary blank crop pairs, exact 0.90 sampling/reference, connected component overlay, area, peak and mass. Rasters are transient and stripped before grading and audit exports; clear on new run or page exit. No secure data committed. No change to physical blank or student multimodal policies.
- 50/50 targeted extracted-source controls passed (45 previous and five new). Browser/module integration and live physical testing remain outstanding. VB deliberately held out; freeze student multimodal policy for independent qualification. No production merge or operational acceptance.

Offline manifest updates 10 JS and 2 HTML hashes; all other asset identities retained.
