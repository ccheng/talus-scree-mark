# RRE-23d/f — Factorized fusion and photometric standardization

Research only, known nominal pose. Factorization P(blank), P(single) P(choice|single), P(exception). Train independent class and conditional choice factors; class-specific feature blocks avoid cancellation of common group features in the earlier shared linear scorer. Choice training restricted to true single marks, exception always withheld. Additional photometric features computed from actual SRE paired blank/completed core and background samples: signed difference in background-relative darkness, texture, background noise and reference/observed ring contrast. No independent per-bubble unit-variance whitening of raw image patches. Compare original feature family vs additional photometry, linear vs small ANN class factor, and regularized Cholesky feature whitening (lambda .15; training-set only, clipping after transform) with linear factors. Choice factor linear throughout. 384 training, 144 calibration, 192 ordinary test, 96 each shifted condition, disjoint seeds but same procedural renderer, not independent layout families. Separate factor temperatures selected on calibration only. Priors implicit in sampled class distribution; no post hoc strong prior in this comparison. Not a complete configurable document factor graph. Actual pinned SRE marks/projective/gray sources used in JS; all three verified identical to branch versions. Nominal thresholds not product acceptance. No production changes. Run node research/rre/benchmark-sre-factors.mjs.

```json
{
  "train": 384,
  "cal": 144,
  "models": {
    "legacyLinear": {
      "classTemperature": 1,
      "choiceTemperature": 0.5,
      "tests": {
        "ordinary": {
          "n": 192,
          "classTopCorrect": 181,
          "choiceTopCorrect": 144,
          "choiceN": 144,
          "nll": 0.1372,
          "policies": {
            "0.9": {
              "correct": 145,
              "wrong": 3,
              "review": 44,
              "exceptionFlag": 15
            },
            "0.95": {
              "correct": 128,
              "wrong": 0,
              "review": 64,
              "exceptionFlag": 14
            },
            "0.99": {
              "correct": 98,
              "wrong": 0,
              "review": 94,
              "exceptionFlag": 12
            }
          }
        },
        "combined": {
          "n": 96,
          "classTopCorrect": 93,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1256,
          "policies": {
            "0.9": {
              "correct": 67,
              "wrong": 0,
              "review": 29,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 64,
              "wrong": 0,
              "review": 32,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 63,
              "wrong": 0,
              "review": 33,
              "exceptionFlag": 8
            }
          }
        },
        "shift": {
          "n": 96,
          "classTopCorrect": 90,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1955,
          "policies": {
            "0.9": {
              "correct": 43,
              "wrong": 0,
              "review": 53,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 5,
              "wrong": 0,
              "review": 91,
              "exceptionFlag": 6
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 96,
              "exceptionFlag": 1
            }
          }
        },
        "novel": {
          "n": 96,
          "classTopCorrect": 93,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1418,
          "policies": {
            "0.9": {
              "correct": 64,
              "wrong": 0,
              "review": 32,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 60,
              "wrong": 0,
              "review": 36,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 96,
              "exceptionFlag": 0
            }
          }
        }
      }
    },
    "photoLinear": {
      "classTemperature": 0.5,
      "choiceTemperature": 0.5,
      "tests": {
        "ordinary": {
          "n": 192,
          "classTopCorrect": 189,
          "choiceTopCorrect": 144,
          "choiceN": 144,
          "nll": 0.0407,
          "policies": {
            "0.9": {
              "correct": 160,
              "wrong": 0,
              "review": 32,
              "exceptionFlag": 16
            },
            "0.95": {
              "correct": 158,
              "wrong": 0,
              "review": 34,
              "exceptionFlag": 16
            },
            "0.99": {
              "correct": 154,
              "wrong": 0,
              "review": 38,
              "exceptionFlag": 16
            }
          }
        },
        "combined": {
          "n": 96,
          "classTopCorrect": 90,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1974,
          "policies": {
            "0.9": {
              "correct": 80,
              "wrong": 6,
              "review": 10,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 79,
              "wrong": 3,
              "review": 14,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 77,
              "wrong": 0,
              "review": 19,
              "exceptionFlag": 8
            }
          }
        },
        "shift": {
          "n": 96,
          "classTopCorrect": 88,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.5043,
          "policies": {
            "0.9": {
              "correct": 76,
              "wrong": 8,
              "review": 12,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 71,
              "wrong": 8,
              "review": 17,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 62,
              "wrong": 8,
              "review": 26,
              "exceptionFlag": 8
            }
          }
        },
        "novel": {
          "n": 96,
          "classTopCorrect": 89,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1788,
          "policies": {
            "0.9": {
              "correct": 76,
              "wrong": 2,
              "review": 18,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 76,
              "wrong": 2,
              "review": 18,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 74,
              "wrong": 0,
              "review": 22,
              "exceptionFlag": 8
            }
          }
        }
      }
    },
    "photoANN": {
      "classTemperature": 0.5,
      "choiceTemperature": 0.5,
      "tests": {
        "ordinary": {
          "n": 192,
          "classTopCorrect": 189,
          "choiceTopCorrect": 144,
          "choiceN": 144,
          "nll": 0.0355,
          "policies": {
            "0.9": {
              "correct": 162,
              "wrong": 0,
              "review": 30,
              "exceptionFlag": 16
            },
            "0.95": {
              "correct": 161,
              "wrong": 0,
              "review": 31,
              "exceptionFlag": 16
            },
            "0.99": {
              "correct": 159,
              "wrong": 0,
              "review": 33,
              "exceptionFlag": 16
            }
          }
        },
        "combined": {
          "n": 96,
          "classTopCorrect": 90,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1344,
          "policies": {
            "0.9": {
              "correct": 81,
              "wrong": 2,
              "review": 13,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 79,
              "wrong": 0,
              "review": 17,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 75,
              "wrong": 0,
              "review": 21,
              "exceptionFlag": 8
            }
          }
        },
        "shift": {
          "n": 96,
          "classTopCorrect": 88,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.4418,
          "policies": {
            "0.9": {
              "correct": 80,
              "wrong": 8,
              "review": 8,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 78,
              "wrong": 8,
              "review": 10,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 73,
              "wrong": 7,
              "review": 16,
              "exceptionFlag": 8
            }
          }
        },
        "novel": {
          "n": 96,
          "classTopCorrect": 90,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.1495,
          "policies": {
            "0.9": {
              "correct": 76,
              "wrong": 2,
              "review": 18,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 74,
              "wrong": 2,
              "review": 20,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 63,
              "wrong": 0,
              "review": 33,
              "exceptionFlag": 8
            }
          }
        }
      }
    },
    "photoWhite": {
      "classTemperature": 0.7,
      "choiceTemperature": 0.5,
      "tests": {
        "ordinary": {
          "n": 192,
          "classTopCorrect": 186,
          "choiceTopCorrect": 144,
          "choiceN": 144,
          "nll": 0.0773,
          "policies": {
            "0.9": {
              "correct": 161,
              "wrong": 2,
              "review": 29,
              "exceptionFlag": 16
            },
            "0.95": {
              "correct": 159,
              "wrong": 1,
              "review": 32,
              "exceptionFlag": 14
            },
            "0.99": {
              "correct": 146,
              "wrong": 0,
              "review": 46,
              "exceptionFlag": 14
            }
          }
        },
        "combined": {
          "n": 96,
          "classTopCorrect": 80,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.446,
          "policies": {
            "0.9": {
              "correct": 72,
              "wrong": 2,
              "review": 22,
              "exceptionFlag": 8
            },
            "0.95": {
              "correct": 72,
              "wrong": 2,
              "review": 22,
              "exceptionFlag": 8
            },
            "0.99": {
              "correct": 67,
              "wrong": 0,
              "review": 29,
              "exceptionFlag": 6
            }
          }
        },
        "shift": {
          "n": 96,
          "classTopCorrect": 80,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.4049,
          "policies": {
            "0.9": {
              "correct": 72,
              "wrong": 5,
              "review": 19,
              "exceptionFlag": 7
            },
            "0.95": {
              "correct": 71,
              "wrong": 3,
              "review": 22,
              "exceptionFlag": 4
            },
            "0.99": {
              "correct": 59,
              "wrong": 0,
              "review": 37,
              "exceptionFlag": 2
            }
          }
        },
        "novel": {
          "n": 96,
          "classTopCorrect": 77,
          "choiceTopCorrect": 72,
          "choiceN": 72,
          "nll": 0.8686,
          "policies": {
            "0.9": {
              "correct": 70,
              "wrong": 1,
              "review": 25,
              "exceptionFlag": 4
            },
            "0.95": {
              "correct": 69,
              "wrong": 1,
              "review": 26,
              "exceptionFlag": 3
            },
            "0.99": {
              "correct": 68,
              "wrong": 0,
              "review": 28,
              "exceptionFlag": 0
            }
          }
        }
      }
    }
  },
  "baseline": {
    "ordinary": {
      "correct": 113,
      "wrong": 0,
      "review": 79
    },
    "combined": {
      "correct": 0,
      "wrong": 0,
      "review": 96
    },
    "shift": {
      "correct": 0,
      "wrong": 0,
      "review": 96
    },
    "novel": {
      "correct": 0,
      "wrong": 0,
      "review": 96
    }
  }
}
```
