# RRE-23e/g — SRE and CPAS morphology evidence fusion

Actual pinned SRE marks and CPAS spatial features. All 74 CPAS measurements extracted; model uses preselected eight indices plus availability and seven SRE measurements. No CPAS forest or handwriting classifier used. 84 training / 84 calibration / 112 test groups, 666/666/888 bubble observations; families 0–1, 2–3, 4–5 respectively. Layout variants share one renderer; repeated mark realizations across conditions within family make rows correlated. Test features stored at six decimal places; training/calibration at original precision. Position-level MC and NR slots, not complete NR value or sheet registration. Train/cal ordinary, low contrast, shadow; test ordinary, low contrast, shift and combined shift/contrast. No key, symbols or IDs as model features. Same nominal pose for all providers. Separate response-type and conditional choice factors; training-only scaling, calibrated temperatures, regularized SGD. Compare single providers, learned joint linear, joint ANN 12/6, equal arithmetic pool and equal geometric pool. Exception hypotheses always withheld; thresholds exploratory. Full SRE mark-reader comparator only, not full CPAS production pipeline. No independent physical reserve.

```json
{
  "train": 84,
  "cal": 84,
  "test": 112,
  "models": {
    "sre": {
      "tc": 0.5,
      "ts": 1,
      "all": {
        "n": 112,
        "nll": 1.795,
        "choiceCorrect": 76,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 56,
            "wrong": 0,
            "review": 56,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 31
          },
          "0.95": {
            "correct": 54,
            "wrong": 0,
            "review": 58,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 29
          },
          "0.99": {
            "correct": 47,
            "wrong": 0,
            "review": 65,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 26
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.0942,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 19,
              "wrong": 0,
              "review": 9,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.1249,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 2.549,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 7,
              "wrong": 0,
              "review": 21,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            },
            "0.95": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 11
            },
            "0.99": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 8
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 4.4119,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 7,
              "wrong": 0,
              "review": 21,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            },
            "0.95": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 14
            },
            "0.99": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 14
            }
          }
        }
      }
    },
    "cpas": {
      "tc": 1,
      "ts": 0.5,
      "all": {
        "n": 112,
        "nll": 3.4586,
        "choiceCorrect": 78,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 34,
            "wrong": 0,
            "review": 78,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 48
          },
          "0.95": {
            "correct": 29,
            "wrong": 0,
            "review": 83,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 47
          },
          "0.99": {
            "correct": 19,
            "wrong": 0,
            "review": 93,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 37
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.0724,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 18,
              "wrong": 0,
              "review": 10,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.4018,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 13,
              "wrong": 0,
              "review": 15,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 0
            },
            "0.95": {
              "correct": 11,
              "wrong": 0,
              "review": 17,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 0
            },
            "0.99": {
              "correct": 3,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 0
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 9.643,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 28
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 28
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 27
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 3.7173,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 18
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 17
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 9
            }
          }
        }
      }
    },
    "joint": {
      "tc": 1,
      "ts": 0.5,
      "all": {
        "n": 112,
        "nll": 1.8296,
        "choiceCorrect": 77,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 50,
            "wrong": 0,
            "review": 62,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 33
          },
          "0.95": {
            "correct": 49,
            "wrong": 0,
            "review": 63,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 29
          },
          "0.99": {
            "correct": 40,
            "wrong": 0,
            "review": 72,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 15
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.0839,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 22,
              "wrong": 0,
              "review": 6,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 22,
              "wrong": 0,
              "review": 6,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            },
            "0.99": {
              "correct": 17,
              "wrong": 0,
              "review": 11,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.1658,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 17,
              "wrong": 0,
              "review": 11,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            },
            "0.95": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 3.7503,
          "choiceCorrect": 19,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 5,
              "wrong": 0,
              "review": 23,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            },
            "0.95": {
              "correct": 5,
              "wrong": 0,
              "review": 23,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 14
            },
            "0.99": {
              "correct": 4,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 5
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 3.3184,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            },
            "0.95": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 13
            },
            "0.99": {
              "correct": 3,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 8
            }
          }
        }
      }
    },
    "jointANN": {
      "tc": 0.5,
      "ts": 0.5,
      "all": {
        "n": 112,
        "nll": 3.1448,
        "choiceCorrect": 77,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 47,
            "wrong": 0,
            "review": 65,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 40
          },
          "0.95": {
            "correct": 47,
            "wrong": 0,
            "review": 65,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 40
          },
          "0.99": {
            "correct": 45,
            "wrong": 0,
            "review": 67,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 39
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.039,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 25,
              "wrong": 0,
              "review": 3,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 25,
              "wrong": 0,
              "review": 3,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 24,
              "wrong": 0,
              "review": 4,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.1845,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 22,
              "wrong": 0,
              "review": 6,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 22,
              "wrong": 0,
              "review": 6,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 5.617,
          "choiceCorrect": 19,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 6.7387,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 20
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 20
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 20
            }
          }
        }
      }
    },
    "mixture": {
      "all": {
        "n": 112,
        "nll": 1.6866,
        "choiceCorrect": 77,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 41,
            "wrong": 0,
            "review": 71,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 31
          },
          "0.95": {
            "correct": 33,
            "wrong": 0,
            "review": 79,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 29
          },
          "0.99": {
            "correct": 22,
            "wrong": 0,
            "review": 90,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 23
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.0818,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 20,
              "wrong": 0,
              "review": 8,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.2278,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 20,
              "wrong": 0,
              "review": 8,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            },
            "0.95": {
              "correct": 13,
              "wrong": 0,
              "review": 15,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 0
            },
            "0.99": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 0
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 3.1833,
          "choiceCorrect": 19,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 9
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 3.2534,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            }
          }
        }
      }
    },
    "geometric": {
      "all": {
        "n": 112,
        "nll": 2.3186,
        "choiceCorrect": 78,
        "choiceN": 80,
        "cutoffs": {
          "0.9": {
            "correct": 53,
            "wrong": 0,
            "review": 59,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 42
          },
          "0.95": {
            "correct": 47,
            "wrong": 0,
            "review": 65,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 40
          },
          "0.99": {
            "correct": 37,
            "wrong": 0,
            "review": 75,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionsFlagged": 35
          }
        }
      },
      "byCondition": {
        "ordinary": {
          "n": 28,
          "nll": 0.0584,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 22,
              "wrong": 0,
              "review": 6,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 20,
              "wrong": 0,
              "review": 8,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.99": {
              "correct": 17,
              "wrong": 0,
              "review": 11,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "lowContrast": {
          "n": 28,
          "nll": 0.17,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 21,
              "wrong": 0,
              "review": 7,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            },
            "0.95": {
              "correct": 19,
              "wrong": 0,
              "review": 9,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 12,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 1
            }
          }
        },
        "shift": {
          "n": 28,
          "nll": 5.2561,
          "choiceCorrect": 20,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 4,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 22
            },
            "0.95": {
              "correct": 3,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 22
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 18
            }
          }
        },
        "combined": {
          "n": 28,
          "nll": 3.79,
          "choiceCorrect": 18,
          "choiceN": 20,
          "cutoffs": {
            "0.9": {
              "correct": 6,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            },
            "0.95": {
              "correct": 5,
              "wrong": 0,
              "review": 23,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 15
            },
            "0.99": {
              "correct": 4,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 14
            }
          }
        }
      }
    }
  },
  "baseline": {
    "all": {
      "n": 112,
      "correct": 46,
      "wrong": 2,
      "review": 64
    },
    "ordinary": {
      "n": 28,
      "correct": 22,
      "wrong": 1,
      "review": 5
    },
    "lowContrast": {
      "n": 28,
      "correct": 22,
      "wrong": 1,
      "review": 5
    },
    "shift": {
      "n": 28,
      "correct": 0,
      "wrong": 0,
      "review": 28
    },
    "combined": {
      "n": 28,
      "correct": 2,
      "wrong": 0,
      "review": 26
    }
  }
}
```
