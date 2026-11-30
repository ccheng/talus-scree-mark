# RRE alternating soft inference experiment

Marginalize a shared response-group blank residual offset, and compute per-bubble marginal marking probabilities over explicit blank, one-mark and two-mark hypotheses. Iterate a bounded coherent local geometric update using persistent outer gradients and robust photometric loss whose darkening residuals are discounted in proportion to mark probability; then re-estimate residuals and posteriors. This is EM-inspired coordinate descent, not formal EM or calibrated Bayesian confidence. It is an alternative, not a replacement for V4. Identity alternatives currently correspond to the initial pose and must be recomputed if this candidate advances. Test four prior stress seeds and four additional seeds, no private data. Results:
[
  {
    "seed": 1111,
    "level": 0.5,
    "outer": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 1,
        "model": {
          "center": -0.021063305628448558,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.021063305628448558,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 2222,
    "level": 1,
    "outer": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 2,
        "model": {
          "center": -0.026206916279277438,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.026206916279277438,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 3333,
    "level": 1.5,
    "outer": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 0,
        "model": {
          "center": -0.03511721846377179,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 4444,
    "level": 2,
    "outer": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 2,
        "model": {
          "center": -0.0407724170342082,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.0407724170342082,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 5671,
    "level": 0.8,
    "outer": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 1,
        "model": {
          "center": -0.025180668376345822,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.025180668376345822,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 6782,
    "level": 1.25,
    "outer": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 1,
        "model": {
          "center": -0.029460080259735268,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.029460080259735268,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 7893,
    "level": 1.75,
    "outer": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 2,
        "model": {
          "center": -0.040074767500531745,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.040074767500531745,
          "sigma": 0.026
        }
      }
    ]
  },
  {
    "seed": 9014,
    "level": 2,
    "outer": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "marginal": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "alternating": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "history": [
      {
        "cycle": 1,
        "changedBlocks": 2,
        "model": {
          "center": -0.04042762660608195,
          "sigma": 0.026
        }
      },
      {
        "cycle": 2,
        "changedBlocks": 0,
        "model": {
          "center": -0.04042762660608195,
          "sigma": 0.026
        }
      }
    ]
  }
]

Need compare on the independent-renderer corpus and held-out different layouts; do not promote merely for better toy coverage.
