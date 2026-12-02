# RRE-23g — Matched training-count control

Post-hoc diagnostic on already inspected families 12–15, not a fresh holdout. Same 196 training observations and distinct additional 56 groups as pose augmentation, but use each additional mean-pose feature row twice rather than one mean and one perturbed node. Same original calibration, fixed model recipe and test evidence. Controls for added groups and number of SGD observations, though not for different minibatch feature diversity. No deployment selection.

```json
{
  "training": 196,
  "distinctAdditionalGroups": 56,
  "result": {
    "groups": 56,
    "models": {
      "sre": {
        "mean": {
          "n": 56,
          "nll": 0.424046437545423,
          "meanExceptionTrueSingle": 0.0017585830169710407,
          "meanExceptionMultiple": 0.9978463583839753,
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
              "exceptionTrue": 4,
              "exceptionFalse": 0
            }
          }
        },
        "marginal": {
          "n": 56,
          "nll": 0.4345143944776848,
          "meanExceptionTrueSingle": 0.013738623760922474,
          "meanExceptionMultiple": 0.9984423593871552,
          "cutoffs": {
            "0.9": {
              "correct": 37,
              "wrong": 0,
              "review": 19,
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
              "exceptionTrue": 4,
              "exceptionFalse": 0
            }
          }
        },
        "meanPoseDisagreement": 0.04676834354571071,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.07004708149938368,
              "meanExceptionTrueSingle": 0.006809942393578919,
              "meanExceptionMultiple": 0.9943835238000893,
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
                  "exceptionTrue": 1,
                  "exceptionFalse": 0
                }
              }
            },
            "marginal": {
              "n": 14,
              "nll": 0.09993685778376085,
              "meanExceptionTrueSingle": 0.032323454460754616,
              "meanExceptionMultiple": 0.9954203966072759,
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
              "nll": 0.6855701007796131,
              "meanExceptionTrueSingle": 0.000012726933090274715,
              "meanExceptionMultiple": 0.9998569282314047,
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
              "nll": 0.7292110308192389,
              "meanExceptionTrueSingle": 0.0006223128217285716,
              "meanExceptionMultiple": 0.999945018652592,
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
              "nll": 0.35989482703503245,
              "meanExceptionTrueSingle": 0.0000213591758118253,
              "meanExceptionMultiple": 0.997145003713599,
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
              "nll": 0.3705577947091679,
              "meanExceptionTrueSingle": 0.020341534145773235,
              "meanExceptionMultiple": 0.9984040859823651,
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
              "nll": 0.5806737408676629,
              "meanExceptionTrueSingle": 0.00019030356540314405,
              "meanExceptionMultiple": 0.9999999777908082,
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
              "nll": 0.538351894598571,
              "meanExceptionTrueSingle": 0.0016671936154334492,
              "meanExceptionMultiple": 0.9999999363063881,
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
          }
        }
      },
      "cpas": {
        "mean": {
          "n": 56,
          "nll": 0.1832045580457368,
          "meanExceptionTrueSingle": 0.0063524501317358244,
          "meanExceptionMultiple": 0.8423918045992567,
          "cutoffs": {
            "0.9": {
              "correct": 41,
              "wrong": 0,
              "review": 15,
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
          "nll": 0.2626520337757156,
          "meanExceptionTrueSingle": 0.0549513184983441,
          "meanExceptionMultiple": 0.8465096733462341,
          "cutoffs": {
            "0.9": {
              "correct": 30,
              "wrong": 0,
              "review": 26,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            },
            "0.95": {
              "correct": 22,
              "wrong": 0,
              "review": 34,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            },
            "0.99": {
              "correct": 13,
              "wrong": 0,
              "review": 43,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            }
          }
        },
        "meanPoseDisagreement": 0.08774625658488676,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.010615891805080652,
              "meanExceptionTrueSingle": 0.0009893304823222861,
              "meanExceptionMultiple": 0.9999823225496547,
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
              "nll": 0.16291017704061184,
              "meanExceptionTrueSingle": 0.1036359928700682,
              "meanExceptionMultiple": 0.9999856096907047,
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
          "combined": {
            "mean": {
              "n": 14,
              "nll": 0.17235828097001593,
              "meanExceptionTrueSingle": 0.007327518442012048,
              "meanExceptionMultiple": 0.9436146581672189,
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
            },
            "marginal": {
              "n": 14,
              "nll": 0.2281912216049405,
              "meanExceptionTrueSingle": 0.01964928172647984,
              "meanExceptionMultiple": 0.8878147892332361,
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
              "nll": 0.4904399766712206,
              "meanExceptionTrueSingle": 0.015162506614286236,
              "meanExceptionMultiple": 0.42597025964303353,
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
              "nll": 0.5251714072198738,
              "meanExceptionTrueSingle": 0.03037255809187923,
              "meanExceptionMultiple": 0.49823831665193935,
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
                  "correct": 4,
                  "wrong": 0,
                  "review": 10,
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
              "nll": 0.0594040827366298,
              "meanExceptionTrueSingle": 0.0019304449883227285,
              "meanExceptionMultiple": 0.9999999780371196,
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
              "nll": 0.13433532923743635,
              "meanExceptionTrueSingle": 0.06614744130494918,
              "meanExceptionMultiple": 0.9999999778090556,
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
                  "correct": 5,
                  "wrong": 0,
                  "review": 9,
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
          }
        }
      },
      "joint": {
        "mean": {
          "n": 56,
          "nll": 0.20057012444023817,
          "meanExceptionTrueSingle": 0.00025931014250772785,
          "meanExceptionMultiple": 0.9804720636205148,
          "cutoffs": {
            "0.9": {
              "correct": 43,
              "wrong": 0,
              "review": 13,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 4,
              "exceptionFalse": 0
            },
            "0.95": {
              "correct": 41,
              "wrong": 0,
              "review": 15,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 3,
              "exceptionFalse": 0
            },
            "0.99": {
              "correct": 37,
              "wrong": 0,
              "review": 19,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 3,
              "exceptionFalse": 0
            }
          }
        },
        "marginal": {
          "n": 56,
          "nll": 0.24196073332500126,
          "meanExceptionTrueSingle": 0.028247223422594142,
          "meanExceptionMultiple": 0.9902036279616561,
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
              "correct": 34,
              "wrong": 0,
              "review": 22,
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
              "exceptionTrue": 3,
              "exceptionFalse": 0
            }
          }
        },
        "meanPoseDisagreement": 0.06263323288950084,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.006350799088556981,
              "meanExceptionTrueSingle": 0.00007668654091027717,
              "meanExceptionMultiple": 0.9999620167832474,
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
                  "correct": 11,
                  "wrong": 0,
                  "review": 3,
                  "falseBlank": 0,
                  "falseSingle": 0,
                  "exceptionTrue": 1,
                  "exceptionFalse": 0
                }
              }
            },
            "marginal": {
              "n": 14,
              "nll": 0.09219728717067069,
              "meanExceptionTrueSingle": 0.06270121754760921,
              "meanExceptionMultiple": 0.9999816665918382,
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
          "combined": {
            "mean": {
              "n": 14,
              "nll": 0.21645259022018595,
              "meanExceptionTrueSingle": 0.000310760074641259,
              "meanExceptionMultiple": 0.9980034183393257,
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
              "nll": 0.2800334685299108,
              "meanExceptionTrueSingle": 0.004452343129278728,
              "meanExceptionMultiple": 0.9983095577152149,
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
              "nll": 0.4288620939411623,
              "meanExceptionTrueSingle": 0.000541889199592613,
              "meanExceptionMultiple": 0.9239228195070551,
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
              "nll": 0.4451201901452192,
              "meanExceptionTrueSingle": 0.01767680846695871,
              "meanExceptionMultiple": 0.9625232877013088,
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
            }
          },
          "shadow": {
            "mean": {
              "n": 14,
              "nll": 0.15061501451104747,
              "meanExceptionTrueSingle": 0.00010790475488676229,
              "meanExceptionMultiple": 0.9999999998524309,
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
                  "correct": 10,
                  "wrong": 0,
                  "review": 4,
                  "falseBlank": 0,
                  "falseSingle": 0,
                  "exceptionTrue": 1,
                  "exceptionFalse": 0
                }
              }
            },
            "marginal": {
              "n": 14,
              "nll": 0.15049198745420447,
              "meanExceptionTrueSingle": 0.028158524546529923,
              "meanExceptionMultiple": 0.9999999998382623,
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
          }
        }
      },
      "jointANN": {
        "mean": {
          "n": 56,
          "nll": 0.5165598241582433,
          "meanExceptionTrueSingle": 0.02345948145753646,
          "meanExceptionMultiple": 0.7673116560470621,
          "cutoffs": {
            "0.9": {
              "correct": 41,
              "wrong": 5,
              "review": 10,
              "falseBlank": 5,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            },
            "0.95": {
              "correct": 36,
              "wrong": 1,
              "review": 19,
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
          "nll": 0.6328230950392065,
          "meanExceptionTrueSingle": 0.07779476656895544,
          "meanExceptionMultiple": 0.802478559599011,
          "cutoffs": {
            "0.9": {
              "correct": 28,
              "wrong": 4,
              "review": 24,
              "falseBlank": 4,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            },
            "0.95": {
              "correct": 20,
              "wrong": 1,
              "review": 35,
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
        "meanPoseDisagreement": 0.07026792711084744,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.30212722633095923,
              "meanExceptionTrueSingle": 0.024352197637477667,
              "meanExceptionMultiple": 0.9034455004575112,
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
              "nll": 0.5034062564640193,
              "meanExceptionTrueSingle": 0.13359217878965618,
              "meanExceptionMultiple": 0.9084924118542189,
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
              "nll": 0.5040367980892317,
              "meanExceptionTrueSingle": 0.023046211938036,
              "meanExceptionMultiple": 0.65019829492164,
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
                  "correct": 8,
                  "wrong": 0,
                  "review": 6,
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
              "nll": 0.5795333502887069,
              "meanExceptionTrueSingle": 0.03465086106299366,
              "meanExceptionMultiple": 0.7379234034851112,
              "cutoffs": {
                "0.9": {
                  "correct": 10,
                  "wrong": 1,
                  "review": 3,
                  "falseBlank": 1,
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
          "lowContrast": {
            "mean": {
              "n": 14,
              "nll": 0.6681408109591441,
              "meanExceptionTrueSingle": 0.02595476600921457,
              "meanExceptionMultiple": 0.5474770781489039,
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
              "nll": 0.7976877641756034,
              "meanExceptionTrueSingle": 0.06421028948894875,
              "meanExceptionMultiple": 0.5954471074732037,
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
              "nll": 0.5919344612536382,
              "meanExceptionTrueSingle": 0.020484750245417602,
              "meanExceptionMultiple": 0.9681257506601932,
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
              "nll": 0.6506650092284962,
              "meanExceptionTrueSingle": 0.07872573693422306,
              "meanExceptionMultiple": 0.9680513155835103,
              "cutoffs": {
                "0.9": {
                  "correct": 7,
                  "wrong": 1,
                  "review": 6,
                  "falseBlank": 1,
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
          "nll": 0.18495808991162804,
          "meanExceptionTrueSingle": 0.004055516574353433,
          "meanExceptionMultiple": 0.920119081491616,
          "cutoffs": {
            "0.9": {
              "correct": 39,
              "wrong": 0,
              "review": 17,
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
              "correct": 27,
              "wrong": 0,
              "review": 29,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            }
          }
        },
        "marginal": {
          "n": 56,
          "nll": 0.24255050301062112,
          "meanExceptionTrueSingle": 0.0343449711296333,
          "meanExceptionMultiple": 0.9224760163666946,
          "cutoffs": {
            "0.9": {
              "correct": 34,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 3,
              "exceptionFalse": 0
            },
            "0.95": {
              "correct": 28,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            },
            "0.99": {
              "correct": 16,
              "wrong": 0,
              "review": 40,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionTrue": 2,
              "exceptionFalse": 0
            }
          }
        },
        "meanPoseDisagreement": 0.062194650523249566,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.0372324320235861,
              "meanExceptionTrueSingle": 0.003899636437950602,
              "meanExceptionMultiple": 0.997182923174872,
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
              "nll": 0.12867219392425902,
              "meanExceptionTrueSingle": 0.0679797236654114,
              "meanExceptionMultiple": 0.9977030031489904,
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
                  "correct": 6,
                  "wrong": 0,
                  "review": 8,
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
          "combined": {
            "mean": {
              "n": 14,
              "nll": 0.18796550862529074,
              "meanExceptionTrueSingle": 0.0036701226875511623,
              "meanExceptionMultiple": 0.9717357931993118,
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
                  "exceptionTrue": 0,
                  "exceptionFalse": 0
                }
              }
            },
            "marginal": {
              "n": 14,
              "nll": 0.25387256279380377,
              "meanExceptionTrueSingle": 0.010135797274104205,
              "meanExceptionMultiple": 0.943879903942914,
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
          "lowContrast": {
            "mean": {
              "n": 14,
              "nll": 0.4098483153518265,
              "meanExceptionTrueSingle": 0.007591932895049031,
              "meanExceptionMultiple": 0.7115576316783163,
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
              "nll": 0.4283186908203324,
              "meanExceptionTrueSingle": 0.025357046118826238,
              "meanExceptionMultiple": 0.7483212013171522,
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
            }
          },
          "shadow": {
            "mean": {
              "n": 14,
              "nll": 0.10478610364580883,
              "meanExceptionTrueSingle": 0.0010603742768629362,
              "meanExceptionMultiple": 0.9999999779139639,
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
            },
            "marginal": {
              "n": 14,
              "nll": 0.15933856450408895,
              "meanExceptionTrueSingle": 0.03390731746019131,
              "meanExceptionMultiple": 0.9999999570577218,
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
      "geometric": {
        "mean": {
          "n": 56,
          "nll": 0.23276032865960786,
          "meanExceptionTrueSingle": 0.0009473677965021627,
          "meanExceptionMultiple": 0.9862410920035631,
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
              "exceptionTrue": 3,
              "exceptionFalse": 0
            }
          }
        },
        "marginal": {
          "n": 56,
          "nll": 0.28679740154204525,
          "meanExceptionTrueSingle": 0.024154757281894416,
          "meanExceptionMultiple": 0.9926752437884472,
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
              "correct": 31,
              "wrong": 0,
              "review": 25,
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
              "exceptionTrue": 3,
              "exceptionFalse": 0
            }
          }
        },
        "meanPoseDisagreement": 0.04824861521866654,
        "byCondition": {
          "shift": {
            "mean": {
              "n": 14,
              "nll": 0.02051361938497163,
              "meanExceptionTrueSingle": 0.002286807490476089,
              "meanExceptionMultiple": 0.9996992304552461,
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
              "nll": 0.10210837170915865,
              "meanExceptionTrueSingle": 0.05929814080847336,
              "meanExceptionMultiple": 0.999847112058496,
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
          "combined": {
            "mean": {
              "n": 14,
              "nll": 0.32225185679075696,
              "meanExceptionTrueSingle": 0.00042711327299492334,
              "meanExceptionMultiple": 0.9971587877780402,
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
              "nll": 0.3832523819631114,
              "meanExceptionTrueSingle": 0.00315152409084178,
              "meanExceptionMultiple": 0.9982905260783459,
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
              "nll": 0.33167176524391406,
              "meanExceptionTrueSingle": 0.0004752451846616858,
              "meanExceptionMultiple": 0.9481063572097087,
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
              "nll": 0.39206521725258753,
              "meanExceptionTrueSingle": 0.016550311784312422,
              "meanExceptionMultiple": 0.9725633453410387,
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
                  "exceptionTrue": 0,
                  "exceptionFalse": 0
                }
              }
            }
          },
          "shadow": {
            "mean": {
              "n": 14,
              "nll": 0.2566040732187887,
              "meanExceptionTrueSingle": 0.0006003052378759527,
              "meanExceptionMultiple": 0.9999999925712576,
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
              "nll": 0.2697636352433238,
              "meanExceptionTrueSingle": 0.01761905244395007,
              "meanExceptionMultiple": 0.9999999916759084,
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
          }
        }
      }
    }
  }
}
```
