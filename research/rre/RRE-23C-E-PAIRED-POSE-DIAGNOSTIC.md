# RRE-23c/e — Paired nominal and exact pose diagnostic

Fresh procedural families 6–7, identical shifted rasters and mark realizations at nominal and exact known translations. 56 response groups per arm, two degradation conditions. Fixed previous train/cal datasets and model configuration; no retraining on paired cases. Exact pose is oracle diagnostic, not deployable inference. All 74 CPAS features retained, same previously selected subset used by fusion. Layout variants share renderer. Position-level results, not whole NR responses or registration outcomes.

```json
{
  "nominal": {
    "train": 84,
    "cal": 84,
    "test": 56,
    "models": {
      "sre": {
        "tc": 0.5,
        "ts": 1,
        "all": {
          "n": 56,
          "nll": 3.8554,
          "choiceCorrect": 39,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 16,
              "wrong": 0,
              "review": 40,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 30
            },
            "0.95": {
              "correct": 15,
              "wrong": 0,
              "review": 41,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 29
            },
            "0.99": {
              "correct": 14,
              "wrong": 0,
              "review": 42,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 23
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 2.8742,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 13
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 13
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 4.8366,
            "choiceCorrect": 19,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 17
              },
              "0.95": {
                "correct": 7,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 16
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 21,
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
          "n": 56,
          "nll": 7.0934,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 47
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 45
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 41
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 10.1993,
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
            "nll": 3.9874,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 19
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
                "exceptionsFlagged": 14
              }
            }
          }
        }
      },
      "joint": {
        "tc": 1,
        "ts": 0.5,
        "all": {
          "n": 56,
          "nll": 3.8564,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 13,
              "wrong": 0,
              "review": 43,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 33
            },
            "0.95": {
              "correct": 12,
              "wrong": 0,
              "review": 44,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 27
            },
            "0.99": {
              "correct": 6,
              "wrong": 0,
              "review": 50,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 4.1496,
            "choiceCorrect": 20,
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
                "correct": 6,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 25,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 3.5632,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 7,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 17
              },
              "0.95": {
                "correct": 6,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 16
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 25,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              }
            }
          }
        }
      },
      "jointANN": {
        "tc": 0.5,
        "ts": 0.5,
        "all": {
          "n": 56,
          "nll": 6.3216,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 39
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 38
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 33
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 5.6409,
            "choiceCorrect": 20,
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
                "exceptionsFlagged": 12
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 7.0023,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 21
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 21
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 21
              }
            }
          }
        }
      },
      "mixture": {
        "all": {
          "n": 56,
          "nll": 3.5187,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 32
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 30
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 25
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 3.515,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 15
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 13
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 3.5224,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 28,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 17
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
                "exceptionsFlagged": 14
              }
            }
          }
        }
      },
      "geometric": {
        "all": {
          "n": 56,
          "nll": 4.8409,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 8,
              "wrong": 0,
              "review": 48,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 38
            },
            "0.95": {
              "correct": 7,
              "wrong": 0,
              "review": 49,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 38
            },
            "0.99": {
              "correct": 4,
              "wrong": 0,
              "review": 52,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 33
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 5.5483,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 2,
                "wrong": 0,
                "review": 26,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 21
              },
              "0.95": {
                "correct": 1,
                "wrong": 0,
                "review": 27,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 21
              },
              "0.99": {
                "correct": 1,
                "wrong": 0,
                "review": 27,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 19
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 4.1334,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 6,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 17
              },
              "0.95": {
                "correct": 6,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 17
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 25,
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
        "n": 56,
        "correct": 3,
        "wrong": 0,
        "review": 53
      },
      "shift": {
        "n": 28,
        "correct": 0,
        "wrong": 0,
        "review": 28
      },
      "combined": {
        "n": 28,
        "correct": 3,
        "wrong": 0,
        "review": 25
      }
    }
  },
  "oracle": {
    "train": 84,
    "cal": 84,
    "test": 56,
    "models": {
      "sre": {
        "tc": 0.5,
        "ts": 1,
        "all": {
          "n": 56,
          "nll": 0.4801,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 31,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 7
            },
            "0.95": {
              "correct": 29,
              "wrong": 0,
              "review": 27,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 5
            },
            "0.99": {
              "correct": 26,
              "wrong": 0,
              "review": 30,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.0688,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 19,
                "wrong": 0,
                "review": 9,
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
                "correct": 17,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 0.8913,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 12,
                "wrong": 0,
                "review": 16,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.95": {
                "correct": 11,
                "wrong": 0,
                "review": 17,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 19,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              }
            }
          }
        }
      },
      "cpas": {
        "tc": 1,
        "ts": 0.5,
        "all": {
          "n": 56,
          "nll": 0.1941,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 34,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.95": {
              "correct": 29,
              "wrong": 0,
              "review": 27,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.99": {
              "correct": 22,
              "wrong": 0,
              "review": 34,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.0962,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 18,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 16,
                "wrong": 0,
                "review": 12,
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
          "combined": {
            "n": 28,
            "nll": 0.2919,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 16,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 13,
                "wrong": 0,
                "review": 15,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 22,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      },
      "joint": {
        "tc": 1,
        "ts": 0.5,
        "all": {
          "n": 56,
          "nll": 0.281,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 34,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.95": {
              "correct": 29,
              "wrong": 0,
              "review": 27,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.99": {
              "correct": 24,
              "wrong": 0,
              "review": 32,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.1148,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 20,
                "wrong": 0,
                "review": 8,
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
          "combined": {
            "n": 28,
            "nll": 0.4473,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 14,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              }
            }
          }
        }
      },
      "jointANN": {
        "tc": 0.5,
        "ts": 0.5,
        "all": {
          "n": 56,
          "nll": 0.5558,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 38,
              "wrong": 1,
              "review": 17,
              "falseBlank": 1,
              "falseSingle": 0,
              "exceptionsFlagged": 8
            },
            "0.95": {
              "correct": 37,
              "wrong": 1,
              "review": 18,
              "falseBlank": 1,
              "falseSingle": 0,
              "exceptionsFlagged": 7
            },
            "0.99": {
              "correct": 34,
              "wrong": 0,
              "review": 22,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 7
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.0231,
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
          "combined": {
            "n": 28,
            "nll": 1.0885,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 13,
                "wrong": 1,
                "review": 14,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              },
              "0.95": {
                "correct": 12,
                "wrong": 1,
                "review": 15,
                "falseBlank": 1,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.99": {
                "correct": 10,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              }
            }
          }
        }
      },
      "mixture": {
        "all": {
          "n": 56,
          "nll": 0.2552,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 30,
              "wrong": 0,
              "review": 26,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.95": {
              "correct": 27,
              "wrong": 0,
              "review": 29,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.99": {
              "correct": 23,
              "wrong": 0,
              "review": 33,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.0808,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 18,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 17,
                "wrong": 0,
                "review": 11,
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
          "combined": {
            "n": 28,
            "nll": 0.4297,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 12,
                "wrong": 0,
                "review": 16,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 18,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 21,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      },
      "geometric": {
        "all": {
          "n": 56,
          "nll": 0.2376,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.95": {
              "correct": 30,
              "wrong": 0,
              "review": 26,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.99": {
              "correct": 24,
              "wrong": 0,
              "review": 32,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 28,
            "nll": 0.0693,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 19,
                "wrong": 0,
                "review": 9,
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
                "exceptionsFlagged": 2
              }
            }
          },
          "combined": {
            "n": 28,
            "nll": 0.406,
            "choiceCorrect": 20,
            "choiceN": 20,
            "cutoffs": {
              "0.9": {
                "correct": 13,
                "wrong": 0,
                "review": 15,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 12,
                "wrong": 0,
                "review": 16,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 20,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              }
            }
          }
        }
      }
    },
    "baseline": {
      "all": {
        "n": 56,
        "correct": 31,
        "wrong": 0,
        "review": 25
      },
      "shift": {
        "n": 28,
        "correct": 22,
        "wrong": 0,
        "review": 6
      },
      "combined": {
        "n": 28,
        "correct": 9,
        "wrong": 0,
        "review": 19
      }
    }
  }
}
```
