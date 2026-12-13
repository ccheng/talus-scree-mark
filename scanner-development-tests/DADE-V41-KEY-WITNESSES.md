# DADE v41 — key qualification and acquisition
Base: c1c4815121dcd95534f93f91a9e6e158a910d275 (v40 physical-test baseline). Student v40 integration function unchanged byte-for-byte; no change to operational key confirmation or recognition thresholds.

- Separate bounded full scanner NR witness pass with frozen print bank and target-page exclusion; no handwriting, answer key, or comparison CSV used. Preserve original witnesses if second read fails; deduplicate by page/site. Aggregate acquisition counters distinguish registration, decisive readings, observable geometry and usable measurements.
- Preserve v40 same-glyph negative experiment; add shadow cross-glyph positive controls using each positive's own glyph mask. Require all available filled sites to qualify, at least four distinct positive positions over two glyphs, and at least three target-glyph negative positions with leave-one-position-out validation. Flagged or missing-pattern sites never recovered.
- Preserve strict and consensus key policies. Localized CNN shadow requires every Tiny reading to agree with the bubble proposal, a corroborating row, no complete-answer conflict, both CNN poses, and all four Tiny slot witnesses at each conflicting CNN slot. No automatic key acceptance.
- Existing rectangular student handwriting reader unchanged. Add aggregate failure diagnostics.
- 19 extracted-source assertions passed, five changed JS modules parsed, v40 student integration source identity checked. Full browser and independent verification outstanding. No confidential material included.
