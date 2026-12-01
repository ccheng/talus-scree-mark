# RRE-23b — Continuous printed-landmark observations

Actual pinned SRE printed-landmarks.js (blob 187836eee8cc0d99a264ab1d20e344f89653c8af), omr-image.js and projective.js executed in isolated JavaScript. Research-only source transform preserves original match return value including null; exposes NCC surface, peak, distant peak, margin, boundary and ambiguity flags, zero-shift score and proposed offset before original .78 / .045 decision thresholds. Invalid input/window or degenerate enrolled patch still returns unavailable. No claim that an observed best match is a correct match. Six procedural patch cases, 24 seeds each, known translation; changed and blank patches are negative controls; ambiguous repeated patch contains competing locations. Not full-page registration, not camera data. Exact JSON parity assertion for original return vs shadow legacy projection. Metrics below. Branch printed-landmarks.js may differ from pinned DTR-R5 source: reproduce using exact pinned source revision, not unverified branch copy. No production changes.

```json
{
  "ordinary": {
    "n": 24,
    "legacyAccepted": 24,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 0,
    "meanPeak": 0.9987,
    "meanMargin": 0.4413,
    "meanOffsetError": 0,
    "parityFailures": 0
  },
  "weak": {
    "n": 24,
    "legacyAccepted": 0,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 24,
    "meanPeak": 0.6725,
    "meanMargin": 0.2998,
    "meanOffsetError": 0,
    "parityFailures": 0
  },
  "ambiguous": {
    "n": 24,
    "legacyAccepted": 14,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 10,
    "meanPeak": 0.8665,
    "meanMargin": 0.1473,
    "meanOffsetError": 4.2917,
    "parityFailures": 0
  },
  "different": {
    "n": 24,
    "legacyAccepted": 1,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 23,
    "meanPeak": 0.5911,
    "meanMargin": 0.0652,
    "meanOffsetError": null,
    "parityFailures": 0
  },
  "occluded": {
    "n": 24,
    "legacyAccepted": 3,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 21,
    "meanPeak": 0.6245,
    "meanMargin": 0.1862,
    "meanOffsetError": 0.189,
    "parityFailures": 0
  },
  "blank": {
    "n": 24,
    "legacyAccepted": 0,
    "continuousAvailable": 24,
    "legacyRejectedRecovered": 24,
    "meanPeak": 0.1287,
    "meanMargin": 0.0141,
    "meanOffsetError": null,
    "parityFailures": 0
  }
}
```
