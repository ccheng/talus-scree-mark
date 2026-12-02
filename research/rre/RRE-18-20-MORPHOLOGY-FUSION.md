# RRE-18–20 — Batch B patch-level morphology and fusion

Exploratory synthetic patch experiment. Five equal-frequency categories: blank, erasure, faint deliberate, narrow/partial deliberate, dark deliberate; first two have unmarked truth. Generated 41x41 observed/reference pairs with illumination, ring displacement, noise and printed NR strokes. Shift introduces smoother erasures, increased registration error, smearing and noise; by design some visual states overlap. Train 400, temperature calibration 200, two disjoint-seed tests 300 each; same renderer and exploratory parameters, not independent photos. Signed ink uses CPAS feature 6; morphology uses all CPAS features (including signed ink); joint uses those plus three frozen forest outputs, jointly fitted regularized logistic regression rather than independent likelihood multiplication. Forest comparator uses P(class 2), not CPAS complete group policy. Temperature selected by calibration-set NLL on a seven-value grid. Fixed confidence cutoffs are exploratory. CPAS feature extraction functions and predictor were checked against repository source ignoring whitespace, executed in isolated JS with actual decoded frozen model bytes. Committed harness imports repository implementations. No new CNN training or handwritten digit evidence; those are separate unresolved experiments. Patch-level errors do not establish response- or sheet-level error rates. Run node research/rre/benchmark-morphology-fusion.mjs.

```json
{
  "train": 400,
  "cal": 200,
  "features": 74,
  "same": {
    "ink": {
      "n": 300,
      "nll": 0.2288,
      "brier": 0.0678,
      "policies": {
        "0.9": {
          "correct": 162,
          "wrong": 0,
          "review": 138,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 96,
          "wrong": 0,
          "review": 204,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 77,
          "wrong": 0,
          "review": 223,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        }
      }
    },
    "morphology": {
      "n": 300,
      "nll": 0.1581,
      "brier": 0.0501,
      "policies": {
        "0.9": {
          "correct": 248,
          "wrong": 3,
          "review": 49,
          "falseBlank": 3,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 3
        },
        "0.95": {
          "correct": 239,
          "wrong": 2,
          "review": 59,
          "falseBlank": 2,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 2
        },
        "0.99": {
          "correct": 209,
          "wrong": 1,
          "review": 90,
          "falseBlank": 1,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 1
        }
      }
    },
    "joint": {
      "n": 300,
      "nll": 0.1575,
      "brier": 0.05,
      "policies": {
        "0.9": {
          "correct": 247,
          "wrong": 2,
          "review": 51,
          "falseBlank": 2,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 2
        },
        "0.95": {
          "correct": 238,
          "wrong": 2,
          "review": 60,
          "falseBlank": 2,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 2
        },
        "0.99": {
          "correct": 208,
          "wrong": 1,
          "review": 91,
          "falseBlank": 1,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 1
        }
      }
    },
    "forest": {
      "n": 300,
      "nll": 0.7483,
      "brier": 0.2696,
      "policies": {
        "0.9": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        }
      }
    }
  },
  "shift": {
    "ink": {
      "n": 300,
      "nll": 0.2867,
      "brier": 0.0924,
      "policies": {
        "0.9": {
          "correct": 139,
          "wrong": 1,
          "review": 160,
          "falseBlank": 0,
          "falseMark": 1,
          "ghostFalseMark": 1,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 111,
          "wrong": 0,
          "review": 189,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 83,
          "wrong": 0,
          "review": 217,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        }
      }
    },
    "morphology": {
      "n": 300,
      "nll": 0.3514,
      "brier": 0.1034,
      "policies": {
        "0.9": {
          "correct": 246,
          "wrong": 22,
          "review": 32,
          "falseBlank": 0,
          "falseMark": 22,
          "ghostFalseMark": 22,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 227,
          "wrong": 12,
          "review": 61,
          "falseBlank": 0,
          "falseMark": 12,
          "ghostFalseMark": 12,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 202,
          "wrong": 3,
          "review": 95,
          "falseBlank": 0,
          "falseMark": 3,
          "ghostFalseMark": 3,
          "weakFalseBlank": 0
        }
      }
    },
    "joint": {
      "n": 300,
      "nll": 0.3563,
      "brier": 0.1042,
      "policies": {
        "0.9": {
          "correct": 247,
          "wrong": 22,
          "review": 31,
          "falseBlank": 0,
          "falseMark": 22,
          "ghostFalseMark": 22,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 227,
          "wrong": 13,
          "review": 60,
          "falseBlank": 0,
          "falseMark": 13,
          "ghostFalseMark": 13,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 203,
          "wrong": 2,
          "review": 95,
          "falseBlank": 0,
          "falseMark": 2,
          "ghostFalseMark": 2,
          "weakFalseBlank": 0
        }
      }
    },
    "forest": {
      "n": 300,
      "nll": 0.7411,
      "brier": 0.2689,
      "policies": {
        "0.9": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.95": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        },
        "0.99": {
          "correct": 0,
          "wrong": 0,
          "review": 300,
          "falseBlank": 0,
          "falseMark": 0,
          "ghostFalseMark": 0,
          "weakFalseBlank": 0
        }
      }
    }
  },
  "temperatures": {
    "ink": 0.5,
    "morphology": 0.7,
    "joint": 0.7,
    "forest": 4
  }
}
```
