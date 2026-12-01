# RRE-23g — Pose-perturbed response training

Fresh synthetic families 12–15, four sheets, 56 distinct response groups; same procedural renderer as previous studies, not independent physical or layout reserve. Fixed previous pose model, five weighted nodes per sheet plus posterior mean. Compare fixed original 84 training groups vs 196 training observations (84 original + 56 previously inspected development groups at mean pose + one deterministic probability-weighted node each); calibration unchanged at 84 groups. No fresh test family in training. Correlated augmented observations are not independent samples. All feature extraction actual pinned SRE/CPAS; compact JSON zeroes unused CPAS indices to avoid connector limits, identical consumed features. Compare at same nominal .95 and report other cutoffs; no post-test model selection. No oracle geometry used in inference, known correct sheet and bounded translation assumed. No device qualification.

```json
{
  "originalTrain": 84,
  "augmentedTrain": 196,
  "calibration": 84,
  "distinctTestGroups": 56,
  "results": {
    "fixed": {
      "groups": 56,
      "models": {
        "sre": {
          "mean": {
            "n": 56,
            "nll": 0.7795127996989625,
            "meanExceptionTrueSingle": 0.1304648872610301,
            "meanExceptionMultiple": 0.9999991544442371,
            "cutoffs": {
              "0.9": {
                "correct": 33,
                "wrong": 0,
                "review": 23,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 3
              },
              "0.95": {
                "correct": 30,
                "wrong": 0,
                "review": 26,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 3
              },
              "0.99": {
                "correct": 22,
                "wrong": 0,
                "review": 34,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.783736120731265,
            "meanExceptionTrueSingle": 0.2218829504382435,
            "meanExceptionMultiple": 0.9999992021703797,
            "cutoffs": {
              "0.9": {
                "correct": 24,
                "wrong": 0,
                "review": 32,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 2
              },
              "0.95": {
                "correct": 22,
                "wrong": 0,
                "review": 34,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 15,
                "wrong": 0,
                "review": 41,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.12505020009532625,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 1.5014687028055385,
                "meanExceptionTrueSingle": 0.3310200270337316,
                "meanExceptionMultiple": 0.9999995400895058,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 3
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 3
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.9781985025219255,
                "meanExceptionTrueSingle": 0.3245419764871672,
                "meanExceptionMultiple": 0.9999995055404862,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.5513602005123877,
                "meanExceptionTrueSingle": 0.0375054198031043,
                "meanExceptionMultiple": 0.9999993965586313,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.7916246100924708,
                "meanExceptionTrueSingle": 0.11713479379198052,
                "meanExceptionMultiple": 0.9999993234904453,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.35803394021273854,
                "meanExceptionTrueSingle": 0.04747475069897688,
                "meanExceptionMultiple": 0.999998445846914,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.6058861090675728,
                "meanExceptionTrueSingle": 0.27218583196627294,
                "meanExceptionMultiple": 0.9999987282417262,
                "cutoffs": {
                  "0.9": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.7071883552651855,
                "meanExceptionTrueSingle": 0.10585935150830764,
                "meanExceptionMultiple": 0.9999992352818975,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.7592352612430905,
                "meanExceptionTrueSingle": 0.17366919950755322,
                "meanExceptionMultiple": 0.999999251408861,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "cpas": {
          "mean": {
            "n": 56,
            "nll": 0.20249133612281983,
            "meanExceptionTrueSingle": 0.013673426192850904,
            "meanExceptionMultiple": 0.8270858655650005,
            "cutoffs": {
              "0.9": {
                "correct": 36,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 31,
                "wrong": 0,
                "review": 25,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 18,
                "wrong": 0,
                "review": 38,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.3016833342695228,
            "meanExceptionTrueSingle": 0.08046193329931398,
            "meanExceptionMultiple": 0.8341414205996383,
            "cutoffs": {
              "0.9": {
                "correct": 24,
                "wrong": 0,
                "review": 32,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 16,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 48,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.10001685225379169,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.0459197287534789,
                "meanExceptionTrueSingle": 0.003807539768048479,
                "meanExceptionMultiple": 0.9998861925746726,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.25658710796924883,
                "meanExceptionTrueSingle": 0.14000508691485225,
                "meanExceptionMultiple": 0.9999219879335003,
                "cutoffs": {
                  "0.9": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.21901107542242151,
                "meanExceptionTrueSingle": 0.018845220826812566,
                "meanExceptionMultiple": 0.9216649069723283,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.2776818268218357,
                "meanExceptionTrueSingle": 0.04240632171318058,
                "meanExceptionMultiple": 0.8643051001180933,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.45602117001492487,
                "meanExceptionTrueSingle": 0.02655540658296776,
                "meanExceptionMultiple": 0.3867940266923796,
                "cutoffs": {
                  "0.9": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.4837436941535785,
                "meanExceptionTrueSingle": 0.051472313798458305,
                "meanExceptionMultiple": 0.4723401988345802,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.08901337030045396,
                "meanExceptionTrueSingle": 0.005485537593574804,
                "meanExceptionMultiple": 0.9999983360206216,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.1887207081334286,
                "meanExceptionTrueSingle": 0.08796401077076485,
                "meanExceptionMultiple": 0.999998395512379,
                "cutoffs": {
                  "0.9": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "joint": {
          "mean": {
            "n": 56,
            "nll": 0.3677160091550693,
            "meanExceptionTrueSingle": 0.023165525106685396,
            "meanExceptionMultiple": 0.9960348948341118,
            "cutoffs": {
              "0.9": {
                "correct": 36,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 33,
                "wrong": 0,
                "review": 23,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 30,
                "wrong": 0,
                "review": 26,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.5135739723632254,
            "meanExceptionTrueSingle": 0.09363933242980024,
            "meanExceptionMultiple": 0.9967018518525244,
            "cutoffs": {
              "0.9": {
                "correct": 27,
                "wrong": 0,
                "review": 29,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 24,
                "wrong": 0,
                "review": 32,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 18,
                "wrong": 0,
                "review": 38,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.08877288911497956,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.3586347329461038,
                "meanExceptionTrueSingle": 0.02250611679691893,
                "meanExceptionMultiple": 0.9998501441104722,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5223953473381828,
                "meanExceptionTrueSingle": 0.08321119824478909,
                "meanExceptionMultiple": 0.9998511461747088,
                "cutoffs": {
                  "0.9": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.4013296219770907,
                "meanExceptionTrueSingle": 0.02398461616613229,
                "meanExceptionMultiple": 0.9972021576156671,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5517785095839373,
                "meanExceptionTrueSingle": 0.07481384697021572,
                "meanExceptionMultiple": 0.9962235548854504,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.30536031989656565,
                "meanExceptionTrueSingle": 0.029449036874124174,
                "meanExceptionMultiple": 0.9876266778981089,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5156861218843796,
                "meanExceptionTrueSingle": 0.16945474803651037,
                "meanExceptionMultiple": 0.99129944117796,
                "cutoffs": {
                  "0.9": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.40553936180051714,
                "meanExceptionTrueSingle": 0.016722330589566188,
                "meanExceptionMultiple": 0.9994605997121989,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.46443591064640183,
                "meanExceptionTrueSingle": 0.047077536467685796,
                "meanExceptionMultiple": 0.9994332651719782,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "jointANN": {
          "mean": {
            "n": 56,
            "nll": 0.8203298241104606,
            "meanExceptionTrueSingle": 0.08265195729011589,
            "meanExceptionMultiple": 0.999981124080733,
            "cutoffs": {
              "0.9": {
                "correct": 39,
                "wrong": 1,
                "review": 16,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 5
              },
              "0.95": {
                "correct": 36,
                "wrong": 1,
                "review": 19,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 3
              },
              "0.99": {
                "correct": 32,
                "wrong": 1,
                "review": 23,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 3
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 1.0235109434123577,
            "meanExceptionTrueSingle": 0.20203045138635015,
            "meanExceptionMultiple": 0.9999769019518341,
            "cutoffs": {
              "0.9": {
                "correct": 25,
                "wrong": 1,
                "review": 30,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 5
              },
              "0.95": {
                "correct": 23,
                "wrong": 1,
                "review": 32,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 4
              },
              "0.99": {
                "correct": 21,
                "wrong": 0,
                "review": 35,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 3
              }
            }
          },
          "meanPoseDisagreement": 0.1140994284628815,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 1.5223803217291179,
                "meanExceptionTrueSingle": 0.13452860101777675,
                "meanExceptionMultiple": 0.9999978480478913,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 3
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 1.7373395116100625,
                "meanExceptionTrueSingle": 0.21725106709055883,
                "meanExceptionMultiple": 0.9999977103316235,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 3
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.2627587051683193,
                "meanExceptionTrueSingle": 0.06538805850875531,
                "meanExceptionMultiple": 0.9999947758650638,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5148898292384031,
                "meanExceptionTrueSingle": 0.16081122108461043,
                "meanExceptionMultiple": 0.9999907501589649,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.5738349394693244,
                "meanExceptionTrueSingle": 0.020334229362259704,
                "meanExceptionMultiple": 0.9999672492931158,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 1,
                    "review": 3,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 1,
                    "review": 3,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 1,
                    "review": 4,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.6620906475121554,
                "meanExceptionTrueSingle": 0.23853941099720477,
                "meanExceptionMultiple": 0.9999643609219635,
                "cutoffs": {
                  "0.9": {
                    "correct": 5,
                    "wrong": 1,
                    "review": 8,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 1,
                    "review": 8,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.9223453300750819,
                "meanExceptionTrueSingle": 0.11035694027167173,
                "meanExceptionMultiple": 0.9999646231168613,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 1
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 1
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 1.1797237852888092,
                "meanExceptionTrueSingle": 0.19152010637302644,
                "meanExceptionMultiple": 0.9999547863947846,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 2
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 1
                  }
                }
              }
            }
          }
        },
        "mixture": {
          "mean": {
            "n": 56,
            "nll": 0.28291541289043726,
            "meanExceptionTrueSingle": 0.0720691567269405,
            "meanExceptionMultiple": 0.9135425100046188,
            "cutoffs": {
              "0.9": {
                "correct": 33,
                "wrong": 0,
                "review": 23,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 29,
                "wrong": 0,
                "review": 27,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 14,
                "wrong": 0,
                "review": 42,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.4114897312274051,
            "meanExceptionTrueSingle": 0.15117244186877873,
            "meanExceptionMultiple": 0.9170703113850088,
            "cutoffs": {
              "0.9": {
                "correct": 25,
                "wrong": 0,
                "review": 31,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 16,
                "wrong": 0,
                "review": 40,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 10,
                "wrong": 0,
                "review": 46,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.10145855627926602,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.2943734569004142,
                "meanExceptionTrueSingle": 0.16741378340089003,
                "meanExceptionMultiple": 0.9999428663320892,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.4558392611223669,
                "meanExceptionTrueSingle": 0.23227353170100976,
                "meanExceptionMultiple": 0.9999607467369933,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.26466735207734865,
                "meanExceptionTrueSingle": 0.02817532031495843,
                "meanExceptionMultiple": 0.9608321517654799,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.3887424591401431,
                "meanExceptionTrueSingle": 0.07977055775258055,
                "meanExceptionMultiple": 0.9321522118042691,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.38091412193401203,
                "meanExceptionTrueSingle": 0.037015078640972324,
                "meanExceptionMultiple": 0.6933962362696469,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5071356417217071,
                "meanExceptionTrueSingle": 0.16182907288236562,
                "meanExceptionMultiple": 0.7361694635381533,
                "cutoffs": {
                  "0.9": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.1917067206499743,
                "meanExceptionTrueSingle": 0.055672444550941225,
                "meanExceptionMultiple": 0.9999987856512595,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.2942415629254031,
                "meanExceptionTrueSingle": 0.13081660513915905,
                "meanExceptionMultiple": 0.9999988234606199,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "geometric": {
          "mean": {
            "n": 56,
            "nll": 0.3059598149612174,
            "meanExceptionTrueSingle": 0.04442998018919449,
            "meanExceptionMultiple": 0.999574344207268,
            "cutoffs": {
              "0.9": {
                "correct": 38,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 33,
                "wrong": 0,
                "review": 23,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 26,
                "wrong": 0,
                "review": 30,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.4703601877576556,
            "meanExceptionTrueSingle": 0.1489777785285683,
            "meanExceptionMultiple": 0.9996766093448055,
            "cutoffs": {
              "0.9": {
                "correct": 27,
                "wrong": 0,
                "review": 29,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 20,
                "wrong": 0,
                "review": 36,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 15,
                "wrong": 0,
                "review": 41,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.11342878724268604,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.35951619130921364,
                "meanExceptionTrueSingle": 0.07408566331070461,
                "meanExceptionMultiple": 0.9999950518714962,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5317169602104342,
                "meanExceptionTrueSingle": 0.19207077170388903,
                "meanExceptionMultiple": 0.9999965511001178,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.30465836266382845,
                "meanExceptionTrueSingle": 0.02802891252508749,
                "meanExceptionMultiple": 0.999800554827141,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.47707369736403943,
                "meanExceptionTrueSingle": 0.09324490807009617,
                "meanExceptionMultiple": 0.9997644457317374,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.31561034929390414,
                "meanExceptionTrueSingle": 0.028142582053553404,
                "meanExceptionMultiple": 0.9985028705343489,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5142987696306381,
                "meanExceptionTrueSingle": 0.1898900904616021,
                "meanExceptionMultiple": 0.9989464869290323,
                "cutoffs": {
                  "0.9": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.24405435657792332,
                "meanExceptionTrueSingle": 0.04746276286743248,
                "meanExceptionMultiple": 0.9999988995960856,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.35835132382551044,
                "meanExceptionTrueSingle": 0.12070534387868592,
                "meanExceptionMultiple": 0.9999989536183347,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 4,
                    "wrong": 0,
                    "review": 10,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 2,
                    "wrong": 0,
                    "review": 12,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        }
      }
    },
    "augmented": {
      "groups": 56,
      "models": {
        "sre": {
          "mean": {
            "n": 56,
            "nll": 0.40795345509119946,
            "meanExceptionTrueSingle": 0.0008209363856473056,
            "meanExceptionMultiple": 0.9928745096885939,
            "cutoffs": {
              "0.9": {
                "correct": 41,
                "wrong": 0,
                "review": 15,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 38,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 35,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.409651028784065,
            "meanExceptionTrueSingle": 0.0061712019140098846,
            "meanExceptionMultiple": 0.9943918897066004,
            "cutoffs": {
              "0.9": {
                "correct": 38,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 36,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 32,
                "wrong": 0,
                "review": 24,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.03974860584217791,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.07110182023842614,
                "meanExceptionTrueSingle": 0.003146501746630101,
                "meanExceptionMultiple": 0.9778117852968532,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.08661917202760569,
                "meanExceptionTrueSingle": 0.014477116387046077,
                "meanExceptionMultiple": 0.9820855816109171,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.6460578515855098,
                "meanExceptionTrueSingle": 0.000009557865049367716,
                "meanExceptionMultiple": 0.9995737784447947,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.6846777195625766,
                "meanExceptionTrueSingle": 0.0002912248426865679,
                "meanExceptionMultiple": 0.9998341845424646,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.362599120855701,
                "meanExceptionTrueSingle": 0.000018098324924654045,
                "meanExceptionMultiple": 0.9941125583522288,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.35950633143255745,
                "meanExceptionTrueSingle": 0.009268286453155077,
                "meanExceptionMultiple": 0.9956480393636329,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.5520550276851611,
                "meanExceptionTrueSingle": 0.0001095876059851009,
                "meanExceptionMultiple": 0.9999999166604988,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5078008921135201,
                "meanExceptionTrueSingle": 0.0006481799731518186,
                "meanExceptionMultiple": 0.999999753309387,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "cpas": {
          "mean": {
            "n": 56,
            "nll": 0.19317937570968507,
            "meanExceptionTrueSingle": 0.0068584264905732235,
            "meanExceptionMultiple": 0.7685354357368771,
            "cutoffs": {
              "0.9": {
                "correct": 41,
                "wrong": 0,
                "review": 15,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 37,
                "wrong": 0,
                "review": 19,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 24,
                "wrong": 0,
                "review": 32,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.2319754753645005,
            "meanExceptionTrueSingle": 0.007493968226757015,
            "meanExceptionMultiple": 0.7105146447349413,
            "cutoffs": {
              "0.9": {
                "correct": 38,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 34,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 21,
                "wrong": 0,
                "review": 35,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.0372241818286417,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.010278076421964823,
                "meanExceptionTrueSingle": 0.0004708002052956583,
                "meanExceptionMultiple": 0.9987570334282949,
                "cutoffs": {
                  "0.9": {
                    "correct": 13,
                    "wrong": 0,
                    "review": 1,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 12,
                    "wrong": 0,
                    "review": 2,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.03537942150010649,
                "meanExceptionTrueSingle": 0.0009044238033271924,
                "meanExceptionMultiple": 0.9895842594487871,
                "cutoffs": {
                  "0.9": {
                    "correct": 12,
                    "wrong": 0,
                    "review": 2,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.18716837127214792,
                "meanExceptionTrueSingle": 0.00636756910373712,
                "meanExceptionMultiple": 0.7482121232041582,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.2461271764799424,
                "meanExceptionTrueSingle": 0.007019101228647876,
                "meanExceptionMultiple": 0.562985908903715,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.5200620635038862,
                "meanExceptionTrueSingle": 0.019590097737965995,
                "meanExceptionMultiple": 0.32717316367918237,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 1,
                    "wrong": 0,
                    "review": 13,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5639327325405991,
                "meanExceptionTrueSingle": 0.020417055143988568,
                "meanExceptionMultiple": 0.2894896440790594,
                "cutoffs": {
                  "0.9": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 0,
                    "review": 9,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.05520899164074154,
                "meanExceptionTrueSingle": 0.0010052389152941244,
                "meanExceptionMultiple": 0.9999994226358729,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.0824625709373541,
                "meanExceptionTrueSingle": 0.001635292731064426,
                "meanExceptionMultiple": 0.999998766508204,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "joint": {
          "mean": {
            "n": 56,
            "nll": 0.19697573588852038,
            "meanExceptionTrueSingle": 0.0012854495990239471,
            "meanExceptionMultiple": 0.9250964021944577,
            "cutoffs": {
              "0.9": {
                "correct": 40,
                "wrong": 0,
                "review": 16,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 37,
                "wrong": 0,
                "review": 19,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 33,
                "wrong": 0,
                "review": 23,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.21414896272354536,
            "meanExceptionTrueSingle": 0.005112621843553202,
            "meanExceptionMultiple": 0.944158908671461,
            "cutoffs": {
              "0.9": {
                "correct": 40,
                "wrong": 0,
                "review": 16,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 36,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 31,
                "wrong": 0,
                "review": 25,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.03851266687848522,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.03253893015196279,
                "meanExceptionTrueSingle": 0.0003943460210773145,
                "meanExceptionMultiple": 0.9937636904243436,
                "cutoffs": {
                  "0.9": {
                    "correct": 12,
                    "wrong": 0,
                    "review": 2,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.03922913041376835,
                "meanExceptionTrueSingle": 0.00249680882767724,
                "meanExceptionMultiple": 0.990154922666334,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.22578166678718858,
                "meanExceptionTrueSingle": 0.0013585919949858384,
                "meanExceptionMultiple": 0.9574984603717923,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.27886261507118515,
                "meanExceptionTrueSingle": 0.003873500249331555,
                "meanExceptionMultiple": 0.9620810485538135,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.37063548549641795,
                "meanExceptionTrueSingle": 0.0029448514955951553,
                "meanExceptionMultiple": 0.7491243631698414,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.4005479206520136,
                "meanExceptionTrueSingle": 0.012432628524526384,
                "meanExceptionMultiple": 0.8244008668805868,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.1589468611185121,
                "meanExceptionTrueSingle": 0.0004440088844374811,
                "meanExceptionMultiple": 0.9999990948118533,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.1379561847572143,
                "meanExceptionTrueSingle": 0.0016475497726776273,
                "meanExceptionMultiple": 0.9999987965851099,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "jointANN": {
          "mean": {
            "n": 56,
            "nll": 0.5406441537499672,
            "meanExceptionTrueSingle": 0.02027041944514524,
            "meanExceptionMultiple": 0.6509035799904035,
            "cutoffs": {
              "0.9": {
                "correct": 41,
                "wrong": 5,
                "review": 10,
                "falseBlank": 5,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 37,
                "wrong": 1,
                "review": 18,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 56,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.6206267923906738,
            "meanExceptionTrueSingle": 0.0253418927837419,
            "meanExceptionMultiple": 0.6333490732522215,
            "cutoffs": {
              "0.9": {
                "correct": 36,
                "wrong": 7,
                "review": 13,
                "falseBlank": 7,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 31,
                "wrong": 2,
                "review": 23,
                "falseBlank": 2,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 56,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.024225348769363737,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.3838264829259125,
                "meanExceptionTrueSingle": 0.01978636228117465,
                "meanExceptionMultiple": 0.7130696354510063,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5009493517505949,
                "meanExceptionTrueSingle": 0.02554716346769273,
                "meanExceptionMultiple": 0.593052727936052,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 2,
                    "review": 3,
                    "falseBlank": 2,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.49713514189331104,
                "meanExceptionTrueSingle": 0.020420867882253262,
                "meanExceptionMultiple": 0.5077948731314609,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 1,
                    "review": 2,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.5695725782789697,
                "meanExceptionTrueSingle": 0.022482361392962717,
                "meanExceptionMultiple": 0.553065187575294,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 1,
                    "review": 2,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.6814617599810087,
                "meanExceptionTrueSingle": 0.022720110444595265,
                "meanExceptionMultiple": 0.414881579612897,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 2,
                    "review": 4,
                    "falseBlank": 2,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 1,
                    "review": 7,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.7902178399148354,
                "meanExceptionTrueSingle": 0.031390176806969816,
                "meanExceptionMultiple": 0.42003288397863636,
                "cutoffs": {
                  "0.9": {
                    "correct": 6,
                    "wrong": 2,
                    "review": 6,
                    "falseBlank": 2,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 5,
                    "wrong": 1,
                    "review": 8,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.600153230199636,
                "meanExceptionTrueSingle": 0.018154337172557787,
                "meanExceptionMultiple": 0.9678682317662499,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 2,
                    "review": 1,
                    "falseBlank": 2,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.6217673996182944,
                "meanExceptionTrueSingle": 0.021947869467342326,
                "meanExceptionMultiple": 0.9672454935189031,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 2,
                    "review": 2,
                    "falseBlank": 2,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 1,
                    "review": 3,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "mixture": {
          "mean": {
            "n": 56,
            "nll": 0.1889211559867128,
            "meanExceptionTrueSingle": 0.0038396814381102653,
            "meanExceptionMultiple": 0.8807049727127354,
            "cutoffs": {
              "0.9": {
                "correct": 39,
                "wrong": 0,
                "review": 17,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 37,
                "wrong": 0,
                "review": 19,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 28,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.21958795961408167,
            "meanExceptionTrueSingle": 0.0068325850703834495,
            "meanExceptionMultiple": 0.852453267220771,
            "cutoffs": {
              "0.9": {
                "correct": 38,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 35,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 22,
                "wrong": 0,
                "review": 34,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.034596521906718435,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.037060315689284924,
                "meanExceptionTrueSingle": 0.0018086509759628797,
                "meanExceptionMultiple": 0.988284409362574,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.059002074018899626,
                "meanExceptionTrueSingle": 0.007690770095186636,
                "meanExceptionMultiple": 0.985834920529852,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 7,
                    "wrong": 0,
                    "review": 7,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.19668956328347278,
                "meanExceptionTrueSingle": 0.003188563484393244,
                "meanExceptionMultiple": 0.8738929508244764,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.25785290927771315,
                "meanExceptionTrueSingle": 0.003655163035667222,
                "meanExceptionMultiple": 0.78141004672309,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.420194937096198,
                "meanExceptionTrueSingle": 0.009804098031445326,
                "meanExceptionMultiple": 0.6606428610157056,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 3,
                    "wrong": 0,
                    "review": 11,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.4303812670399011,
                "meanExceptionTrueSingle": 0.014842670798571822,
                "meanExceptionMultiple": 0.6425688417213461,
                "cutoffs": {
                  "0.9": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 0,
                    "wrong": 0,
                    "review": 14,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.10173980787789537,
                "meanExceptionTrueSingle": 0.0005574132606396126,
                "meanExceptionMultiple": 0.9999996696481859,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.13111558811981291,
                "meanExceptionTrueSingle": 0.0011417363521081217,
                "meanExceptionMultiple": 0.9999992599087955,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        },
        "geometric": {
          "mean": {
            "n": 56,
            "nll": 0.22388939720813159,
            "meanExceptionTrueSingle": 0.0005094432238515185,
            "meanExceptionMultiple": 0.9735060037869651,
            "cutoffs": {
              "0.9": {
                "correct": 42,
                "wrong": 1,
                "review": 13,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 39,
                "wrong": 0,
                "review": 17,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 34,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 2,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 56,
            "nll": 0.25944321807341597,
            "meanExceptionTrueSingle": 0.00277131805176825,
            "meanExceptionMultiple": 0.9808567624948091,
            "cutoffs": {
              "0.9": {
                "correct": 41,
                "wrong": 1,
                "review": 14,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionTrue": 4,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 39,
                "wrong": 0,
                "review": 17,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              },
              "0.99": {
                "correct": 32,
                "wrong": 0,
                "review": 24,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 3,
                "exceptionFalse": 0
              }
            }
          },
          "meanPoseDisagreement": 0.02477609055388035,
          "byCondition": {
            "shift": {
              "mean": {
                "n": 14,
                "nll": 0.01978757980714919,
                "meanExceptionTrueSingle": 0.0008593907892298816,
                "meanExceptionMultiple": 0.9948363054418994,
                "cutoffs": {
                  "0.9": {
                    "correct": 12,
                    "wrong": 0,
                    "review": 2,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.04224048329391108,
                "meanExceptionTrueSingle": 0.0021270226157067682,
                "meanExceptionMultiple": 0.9927637160558656,
                "cutoffs": {
                  "0.9": {
                    "correct": 12,
                    "wrong": 0,
                    "review": 2,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 11,
                    "wrong": 0,
                    "review": 3,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "combined": {
              "mean": {
                "n": 14,
                "nll": 0.29786735418925064,
                "meanExceptionTrueSingle": 0.00035511168479738847,
                "meanExceptionMultiple": 0.9883655401029342,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.35666561256194046,
                "meanExceptionTrueSingle": 0.0011182045856278182,
                "meanExceptionMultiple": 0.9923638349020723,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "lowContrast": {
              "mean": {
                "n": 14,
                "nll": 0.3366690228682531,
                "meanExceptionTrueSingle": 0.000498168402279122,
                "meanExceptionMultiple": 0.9108222383130524,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 8,
                    "wrong": 0,
                    "review": 6,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.387052616957245,
                "meanExceptionTrueSingle": 0.007123701443413464,
                "meanExceptionMultiple": 0.9382996038493088,
                "cutoffs": {
                  "0.9": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 6,
                    "wrong": 0,
                    "review": 8,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 0,
                    "exceptionFalse": 0
                  }
                }
              }
            },
            "shadow": {
              "mean": {
                "n": 14,
                "nll": 0.2412336319678734,
                "meanExceptionTrueSingle": 0.0003251020190996814,
                "meanExceptionMultiple": 0.9999999312899744,
                "cutoffs": {
                  "0.9": {
                    "correct": 11,
                    "wrong": 1,
                    "review": 2,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              },
              "marginal": {
                "n": 14,
                "nll": 0.25181415948056707,
                "meanExceptionTrueSingle": 0.0007163435623249489,
                "meanExceptionMultiple": 0.9999998951719901,
                "cutoffs": {
                  "0.9": {
                    "correct": 10,
                    "wrong": 1,
                    "review": 3,
                    "falseBlank": 1,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.95": {
                    "correct": 10,
                    "wrong": 0,
                    "review": 4,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  },
                  "0.99": {
                    "correct": 9,
                    "wrong": 0,
                    "review": 5,
                    "falseBlank": 0,
                    "falseSingle": 0,
                    "exceptionTrue": 1,
                    "exceptionFalse": 0
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
```
