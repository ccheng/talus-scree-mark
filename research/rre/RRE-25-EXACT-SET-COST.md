# RRE-25 — Exact-set computational characterization

Same posterior as RRE-22b; no approximation, changes to model thresholds or increase in supported choices. Typed arrays for counts and probabilities, precomputed cardinality priors, five fixed offset sums evaluated without per-hypothesis array allocation, stable normalization. Compare all posterior probabilities across 40 deterministic score vectors for each n, randomized noise/offset and ambiguity options; then time repeated evaluation in the isolated JS runtime using Date.now. Timing is an exploratory local benchmark, not iPhone, Node CI or full-sheet latency. 2^n scaling remains; typed-array working storage for the five offset sums and log/probabilities is about 48*2^n bytes plus counts, small vectors and runtime overhead. Do not conflate this bound with browser/phone peak memory. Run `node --input-type=module -e "import {setDistribution} from './research/rre/pose-response-inference.mjs'; import {fastSetDistribution,testSetOptimization} from './research/rre/fast-set-distribution.mjs'; console.log(testSetOptimization(setDistribution,fastSetDistribution))"`.

```json
[
  {
    "n": 2,
    "hypotheses": 4,
    "reps": 240,
    "maxDelta": 4.440892098500626e-16,
    "maxNorm": 2.220446049250313e-16,
    "disagree": 0,
    "oldMs": 10,
    "fastMs": 9,
    "checksum": 36.84904580129158
  },
  {
    "n": 4,
    "hypotheses": 16,
    "reps": 240,
    "maxDelta": 4.440892098500626e-16,
    "maxNorm": 2.220446049250313e-16,
    "disagree": 0,
    "oldMs": 22,
    "fastMs": 21,
    "checksum": 5.553701462911419
  },
  {
    "n": 6,
    "hypotheses": 64,
    "reps": 240,
    "maxDelta": 5.551115123125783e-16,
    "maxNorm": 6.661338147750939e-16,
    "disagree": 0,
    "oldMs": 41,
    "fastMs": 38,
    "checksum": 0.5607014757369084
  },
  {
    "n": 10,
    "hypotheses": 1024,
    "reps": 120,
    "maxDelta": 8.881784197001252e-16,
    "maxNorm": 3.1086244689504383e-15,
    "disagree": 0,
    "oldMs": 154,
    "fastMs": 131,
    "checksum": 2.55345683768459e-7
  },
  {
    "n": 11,
    "hypotheses": 2048,
    "reps": 120,
    "maxDelta": 7.771561172376096e-16,
    "maxNorm": 1.7763568394002505e-15,
    "disagree": 0,
    "oldMs": 308,
    "fastMs": 234,
    "checksum": 8.787563129706768e-11
  },
  {
    "n": 12,
    "hypotheses": 4096,
    "reps": 120,
    "maxDelta": 7.771561172376096e-16,
    "maxNorm": 3.552713678800501e-15,
    "disagree": 0,
    "oldMs": 578,
    "fastMs": 463,
    "checksum": 6.9926701661193066e-12
  }
]
```
