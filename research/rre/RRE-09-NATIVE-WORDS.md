# Native visual word correspondence

Browser-compatible implementation of connected-component extraction, glyph-size filtering, horizontal morphological joining, normalized word-shape/gradient descriptors, mutual distinctiveness matching, robust affine estimation with spatially separate holdout. No text transcription, no training, no external libraries. Compare with the OpenCV word-shape implementation and the native coarse-pyramid matcher. Procedural fake-glyph stress results are not expected to predict document-word matching quality:
[
  {
    "seed": 837,
    "status": "unavailable",
    "matches": 0,
    "result": null
  },
  {
    "seed": 1417,
    "status": "unavailable",
    "matches": 0,
    "result": null
  }
]

Need qualification on different layouts and device timing. Research only.
