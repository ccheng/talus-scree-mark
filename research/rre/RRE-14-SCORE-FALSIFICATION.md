# RRE-14: score-domain falsification of empirical Bayes

Research only. RRE-5/RRE-7 continuation; no production changes or thresholds selected. The generator directly samples signed-ink scores, not pixels. It intentionally explores class prevalence, correlated row offset, weak marks, erasure ghosts, and unsupported triple-mark cases. Twelve deterministic seeds per scenario, 60 rows per seed (half four choices, half ten), 720 observations per scenario. The five methods share identical scores. Exact marked-set correctness is required; review is abstention. Erasure ghosts have empty truth. A triple is wrong if accepted as a subset. This does not represent a physical error rate, independent blinded evidence, or calibrated confidence. Method em018fixed uses very large pseudocount to approximate fixed prior with matching likelihoods and decision cutoffs. Parameter selections are exploratory and no optimization was performed. Six engine function bodies were checked against the repository version with whitespace ignored and executed in an isolated JavaScript runtime; the committed harness imports the actual engine. Run `node research/rre/benchmark-score-falsification.mjs` to reproduce.

## Results

```json
{
  "ordinary": {
    "v4": {
      "correct": 457,
      "wrong": 0,
      "review": 263,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 587,
      "wrong": 0,
      "review": 133,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 580,
      "wrong": 0,
      "review": 140,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 580,
      "wrong": 0,
      "review": 140,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 379,
      "wrong": 0,
      "review": 341,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "blank-heavy": {
    "v4": {
      "correct": 82,
      "wrong": 0,
      "review": 638,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 665,
      "wrong": 0,
      "review": 55,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 661,
      "wrong": 0,
      "review": 59,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 639,
      "wrong": 0,
      "review": 81,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 253,
      "wrong": 0,
      "review": 467,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "all-blank": {
    "v4": {
      "correct": 0,
      "wrong": 0,
      "review": 720,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 719,
      "wrong": 0,
      "review": 1,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 717,
      "wrong": 0,
      "review": 3,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 714,
      "wrong": 0,
      "review": 6,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 234,
      "wrong": 1,
      "review": 485,
      "falseBlank": 0,
      "falseMark": 1,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "weak-marks": {
    "v4": {
      "correct": 65,
      "wrong": 1,
      "review": 654,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 1,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 125,
      "wrong": 103,
      "review": 492,
      "falseBlank": 102,
      "falseMark": 0,
      "wrongSet": 1,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 182,
      "wrong": 61,
      "review": 477,
      "falseBlank": 58,
      "falseMark": 0,
      "wrongSet": 3,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 138,
      "wrong": 20,
      "review": 562,
      "falseBlank": 17,
      "falseMark": 0,
      "wrongSet": 3,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 67,
      "wrong": 7,
      "review": 646,
      "falseBlank": 7,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "erasure-ghosts": {
    "v4": {
      "correct": 349,
      "wrong": 20,
      "review": 351,
      "falseBlank": 0,
      "falseMark": 20,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 418,
      "wrong": 25,
      "review": 277,
      "falseBlank": 0,
      "falseMark": 25,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 417,
      "wrong": 46,
      "review": 257,
      "falseBlank": 0,
      "falseMark": 46,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 417,
      "wrong": 46,
      "review": 257,
      "falseBlank": 0,
      "falseMark": 46,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 242,
      "wrong": 14,
      "review": 464,
      "falseBlank": 0,
      "falseMark": 14,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "large-local-offset": {
    "v4": {
      "correct": 9,
      "wrong": 0,
      "review": 711,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em026": {
      "correct": 21,
      "wrong": 0,
      "review": 699,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018": {
      "correct": 21,
      "wrong": 0,
      "review": 699,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018strict": {
      "correct": 21,
      "wrong": 0,
      "review": 699,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    },
    "em018fixed": {
      "correct": 6,
      "wrong": 0,
      "review": 714,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0,
      "wrongMultiple": 0
    }
  },
  "triple-marks": {
    "v4": {
      "correct": 454,
      "wrong": 58,
      "review": 208,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 58,
      "wrongMultiple": 58
    },
    "em026": {
      "correct": 83,
      "wrong": 67,
      "review": 570,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 67,
      "wrongMultiple": 67
    },
    "em018": {
      "correct": 104,
      "wrong": 67,
      "review": 549,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 67,
      "wrongMultiple": 67
    },
    "em018strict": {
      "correct": 104,
      "wrong": 67,
      "review": 549,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 67,
      "wrongMultiple": 67
    },
    "em018fixed": {
      "correct": 349,
      "wrong": 66,
      "review": 305,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 66,
      "wrongMultiple": 66
    }
  }
}
```
