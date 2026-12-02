# RRE-23 — Fresh photographic renderer characterization

Two newly authored 660×840 layout families, each six MC groups plus two four-column vertical NR items (14 response positions), rendered with Pillow DejaVu fonts and OpenCV local warp, blur, lighting, perspective projection and inverse rectification. Six valid and three invalid/unusable captures per family. Seeded pencil-like strokes, weak and erasure controls. This is a PSDE-authored fresh renderer, not a blinded or independent reserve and not real camera photographs. Corpus generated locally with Pillow 12.3.0, NumPy 2.3.5, OpenCV 4.13.0; CI versions may differ. No private data. The V2 candidate and optimized posterior function bodies used in the local Node 22.16.0 execution matched whitespace-normalized FNV-1a checksums of the committed source (6c04e662 and b71ea3ff); sample function copied from engine. No tuning after opening the new corpus. Clean-blank shortcut disabled. Timing is host-side only, primarily time to reject. No baseline executed in local run; separate CI runner compares with V4. Result: all 12 valid captures withheld, all six invalid/unusable withheld, 252 total response positions withheld (168 from valid captures). Zero errors is vacuous here. This is a failed generalization test, not a safe recognition solution.

```json
[
  {
    "family": "family-0",
    "case": "ordinary",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 201,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "warp",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "printed-content-mismatch-or-insufficient-evidence",
    "ms": 75,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "shadow",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 110,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "blur",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 90,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "weak",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 86,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "erasure",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 101,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "different-text",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 83,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "row-shift",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 86,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-0",
    "case": "crop",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "printed-content-mismatch-or-insufficient-evidence",
    "ms": 63,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "ordinary",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 92,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "warp",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "printed-content-mismatch-or-insufficient-evidence",
    "ms": 95,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "shadow",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 97,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "blur",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 88,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "weak",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 80,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "erasure",
    "wrongLayout": false,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 114,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "different-text",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 82,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "row-shift",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "inconsistent-printed-bubble-geometry",
    "ms": 81,
    "correct": 0,
    "wrong": 0,
    "review": 14
  },
  {
    "family": "family-1",
    "case": "crop",
    "wrongLayout": true,
    "identity": "unknown",
    "reason": "printed-content-mismatch-or-insufficient-evidence",
    "ms": 60,
    "correct": 0,
    "wrong": 0,
    "review": 14
  }
]
```

Reproduce from the repository with `python research/rre/fresh-photographic-corpus.py /tmp/rre-fresh` and run `node research/rre/compare-unified-corpus.mjs /tmp/rre-fresh/family-0` and family-1. The latter also evaluates V4 and has a different reporting schema. Preserve the results rather than tuning the failed candidate on this corpus.
