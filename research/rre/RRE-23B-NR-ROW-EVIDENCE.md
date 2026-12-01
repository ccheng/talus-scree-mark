# RRE-23b — Alberta NR displaced-row continuous evidence

Pinned SRE markerless-registration.js source slice. Preserve original displacedNrRows findings exactly; research adapter evaluates all ten enrolled rows and eight prior fractional pitch hypotheses, retaining candidates and sector counts for all four columns, even when original weak-site gate would skip a row. Existing spatial, radius, uniqueness and distance-to-enrolled-site relationships unchanged. 168 synthetic feature-domain cases, supplied observed ring centers and support values (not raster extraction). Original and research legacy results compared exactly. Weak displaced, partial displacement and no-weak-trigger controls deliberately simulate situations where original binary findings omit evidence; these are not proof of actual capture behavior. No production changes.

```json
{
  "ordinary": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 0,
    "withTwoStrong": 0,
    "withThreeWeak": 0,
    "probes": 1920
  },
  "displaced": {
    "n": 24,
    "legacyFindings": 24,
    "withThreeStrong": 24,
    "withTwoStrong": 24,
    "withThreeWeak": 24,
    "probes": 1920
  },
  "partial": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 0,
    "withTwoStrong": 24,
    "withThreeWeak": 0,
    "probes": 1920
  },
  "weak-displaced": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 0,
    "withTwoStrong": 0,
    "withThreeWeak": 24,
    "probes": 1920
  },
  "occluded": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 0,
    "withTwoStrong": 0,
    "withThreeWeak": 0,
    "probes": 1920
  },
  "single-spur": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 0,
    "withTwoStrong": 0,
    "withThreeWeak": 0,
    "probes": 1920
  },
  "no-weak-trigger": {
    "n": 24,
    "legacyFindings": 0,
    "withThreeStrong": 24,
    "withTwoStrong": 24,
    "withThreeWeak": 24,
    "probes": 1920
  }
}
```
