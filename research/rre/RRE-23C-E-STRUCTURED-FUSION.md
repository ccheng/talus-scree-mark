# RRE-23c/e — Preliminary structured response fusion

Known nominal geometry; SRE mark evidence from actual baseline source with research instrumentation. Position-level only: MC 4/5 and NR digit groups 10, no end-to-end NR format or page registration. Hypotheses blank, each single choice, and explicit exception (multiple-mark) class; exception never auto-accepted. Permutation-shared scorer uses group maximum/rival/margin, mean ink, contrast, support, availability and per-choice raw/signed/printed-reference measurements. Original categorical status excluded from model input. Linear shared hypothesis logit (raw and training-set z-score) vs two hidden layers [12,6] tanh, joint group softmax and cross-entropy, regularized SGD. Temperature fit separately on 192 calibration groups. 480 train, 240 ordinary test and 120 each combined/unseen degradation, distinct seeds but same synthetic renderer, not layout-family or real photograph holdout. Training class frequencies explicitly reported; exploratory strong prior [blank .08, single .90, exception .02] applied as class-prior shift to calibrated logits, only valid under label-shift assumption. Strict-single diagnostic conditions on true single class and ignores invalid inputs; not a production policy. No automatic decisions on exception class. Thresholds not selected for deployment. No answer key passed to inference. Actual source executed via isolated JS. Run node research/rre/benchmark-sre-fusion.mjs. No CI or device qualification.

```json
{
  "train": 480,
  "cal": 192,
  "trainClass": [
    80,
    360,
    40
  ],
  "models": {
    "linearRaw": {
      "T": 0.7,
      "calNll": 0.44001344945043136,
      "tests": {
        "ordinary": {
          "empirical": {
            "n": 240,
            "nll": 0.4396,
            "topCorrect": 200,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 144,
                "wrong": 5,
                "review": 91,
                "falseBlank": 0,
                "falseSingle": 5,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 138,
                "wrong": 3,
                "review": 99,
                "falseBlank": 0,
                "falseSingle": 3,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 87,
                "wrong": 0,
                "review": 153,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 240,
            "nll": 0.5121,
            "topCorrect": 201,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 162,
                "wrong": 5,
                "review": 73,
                "falseBlank": 0,
                "falseSingle": 5,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 149,
                "wrong": 5,
                "review": 86,
                "falseBlank": 0,
                "falseSingle": 5,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 122,
                "wrong": 1,
                "review": 117,
                "falseBlank": 0,
                "falseSingle": 1,
                "exceptionFlag": 0
              }
            }
          }
        },
        "combined": {
          "empirical": {
            "n": 120,
            "nll": 0.3528,
            "topCorrect": 105,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 0.469,
            "topCorrect": 102,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          }
        },
        "unseen": {
          "empirical": {
            "n": 120,
            "nll": 0.3496,
            "topCorrect": 107,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 60,
                "wrong": 0,
                "review": 60,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 2,
                "wrong": 0,
                "review": 118,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 0.4521,
            "topCorrect": 103,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 90,
                "wrong": 0,
                "review": 30,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          }
        }
      }
    },
    "linearZ": {
      "T": 0.7,
      "calNll": 0.32008685661561886,
      "tests": {
        "ordinary": {
          "empirical": {
            "n": 240,
            "nll": 0.3207,
            "topCorrect": 202,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 161,
                "wrong": 0,
                "review": 79,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 152,
                "wrong": 0,
                "review": 88,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 130,
                "wrong": 0,
                "review": 110,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 240,
            "nll": 0.3603,
            "topCorrect": 209,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 165,
                "wrong": 3,
                "review": 72,
                "falseBlank": 0,
                "falseSingle": 3,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 164,
                "wrong": 1,
                "review": 75,
                "falseBlank": 0,
                "falseSingle": 1,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 145,
                "wrong": 0,
                "review": 95,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          }
        },
        "combined": {
          "empirical": {
            "n": 120,
            "nll": 0.5055,
            "topCorrect": 100,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 72,
                "wrong": 0,
                "review": 48,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 40,
                "wrong": 0,
                "review": 80,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 0.4246,
            "topCorrect": 100,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 78,
                "wrong": 0,
                "review": 42,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 14,
                "wrong": 0,
                "review": 106,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          }
        },
        "unseen": {
          "empirical": {
            "n": 120,
            "nll": 0.9391,
            "topCorrect": 64,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 0.589,
            "topCorrect": 97,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 2,
                "wrong": 0,
                "review": 118,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 0
              }
            }
          }
        }
      }
    },
    "annZ": {
      "T": 0.7,
      "calNll": 0.0443817902480729,
      "tests": {
        "ordinary": {
          "empirical": {
            "n": 240,
            "nll": 0.0648,
            "topCorrect": 230,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 205,
                "wrong": 1,
                "review": 34,
                "falseBlank": 0,
                "falseSingle": 1,
                "exceptionFlag": 19
              },
              "0.95": {
                "correct": 202,
                "wrong": 0,
                "review": 38,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 19
              },
              "0.99": {
                "correct": 192,
                "wrong": 0,
                "review": 48,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 19
              }
            }
          },
          "strong": {
            "n": 240,
            "nll": 0.101,
            "topCorrect": 228,
            "strictSingleCorrect": 180,
            "strictSingleN": 180,
            "policies": {
              "0.9": {
                "correct": 206,
                "wrong": 2,
                "review": 32,
                "falseBlank": 0,
                "falseSingle": 2,
                "exceptionFlag": 19
              },
              "0.95": {
                "correct": 205,
                "wrong": 1,
                "review": 34,
                "falseBlank": 0,
                "falseSingle": 1,
                "exceptionFlag": 19
              },
              "0.99": {
                "correct": 197,
                "wrong": 0,
                "review": 43,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 15
              }
            }
          }
        },
        "combined": {
          "empirical": {
            "n": 120,
            "nll": 0.7243,
            "topCorrect": 101,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 72,
                "wrong": 0,
                "review": 48,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              },
              "0.95": {
                "correct": 62,
                "wrong": 0,
                "review": 58,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              },
              "0.99": {
                "correct": 21,
                "wrong": 0,
                "review": 99,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 0.5515,
            "topCorrect": 110,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 80,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              },
              "0.95": {
                "correct": 79,
                "wrong": 0,
                "review": 41,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              },
              "0.99": {
                "correct": 55,
                "wrong": 0,
                "review": 65,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 10
              }
            }
          }
        },
        "unseen": {
          "empirical": {
            "n": 120,
            "nll": 5.9553,
            "topCorrect": 10,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 112
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 103
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 49
              }
            }
          },
          "strong": {
            "n": 120,
            "nll": 4.6624,
            "topCorrect": 10,
            "strictSingleCorrect": 90,
            "strictSingleN": 90,
            "policies": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 102
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 89
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 120,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionFlag": 13
              }
            }
          }
        }
      }
    }
  },
  "baseline": {
    "ordinary": {
      "correct": 140,
      "wrong": 0,
      "review": 100
    },
    "combined": {
      "correct": 0,
      "wrong": 0,
      "review": 120
    },
    "unseen": {
      "correct": 0,
      "wrong": 0,
      "review": 120
    }
  }
}
```
