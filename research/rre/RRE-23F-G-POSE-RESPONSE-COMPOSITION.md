# RRE-23f/g — Learned pose and response composition

Four held-out synthetic translation sheets (families 8–11), 56 response groups per arm; same raster/truth in nominal, estimated and oracle arms. The estimated transform is the previously fixed joint ring/print posterior mean, with pose-model training only on families 0–3; response models trained/calibrated using the prior committed SRE/CPAS datasets. Neither pose truth nor response truth used in inference; truth used only for generation and scoring. No retuning on test. Three arms use identical actual SRE/CPAS evidence extraction, with reference fixed and completed-image pose changed. Translation-only conditional correct enrolled form, not full registration. Models use the prior fixed feature choices and fitting recipe; all 74 CPAS features retained in compact evidence files. Posterior mean is point estimate, not pose-marginalized response inference. Synthetic groups and sheets correlated; no independent physical qualification.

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
          "nll": 3.2758,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 14,
              "wrong": 0,
              "review": 42,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 27
            },
            "0.95": {
              "correct": 13,
              "wrong": 0,
              "review": 43,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 23
            },
            "0.99": {
              "correct": 8,
              "wrong": 0,
              "review": 48,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 5.3884,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 3.4884,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.95": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              },
              "0.99": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 2.0581,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.95": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.99": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 2.1682,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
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
          "nll": 7.1827,
          "choiceCorrect": 36,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 42
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 42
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
            "n": 14,
            "nll": 10.3145,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 6.2433,
            "choiceCorrect": 9,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 13
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 2.1161,
            "choiceCorrect": 7,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 10.0566,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 14
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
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
          "nll": 3.5919,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 6,
              "wrong": 0,
              "review": 50,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 23
            },
            "0.95": {
              "correct": 4,
              "wrong": 0,
              "review": 52,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 22
            },
            "0.99": {
              "correct": 1,
              "wrong": 0,
              "review": 55,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 10
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 5.0812,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.95": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 3.8911,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.5375,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 3.8576,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.95": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.99": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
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
          "nll": 5.5972,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 1,
              "wrong": 0,
              "review": 55,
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
              "exceptionsFlagged": 28
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 5.5945,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 7.0202,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 12
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 4.586,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 5.188,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              }
            }
          }
        }
      },
      "mixture": {
        "all": {
          "n": 56,
          "nll": 3.5584,
          "choiceCorrect": 38,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 23
            },
            "0.95": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 22
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 16
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 5.9283,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 3.7513,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 8
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.7429,
            "choiceCorrect": 8,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 2.8111,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 6
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              }
            }
          }
        }
      },
      "geometric": {
        "all": {
          "n": 56,
          "nll": 4.6001,
          "choiceCorrect": 39,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 1,
              "wrong": 0,
              "review": 55,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 39
            },
            "0.95": {
              "correct": 1,
              "wrong": 0,
              "review": 55,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 34
            },
            "0.99": {
              "correct": 0,
              "wrong": 0,
              "review": 56,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 26
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 6.8542,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 10
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 4.4035,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 10
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 7
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.8227,
            "choiceCorrect": 9,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 5
              },
              "0.95": {
                "correct": 1,
                "wrong": 0,
                "review": 13,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 5.3198,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 12
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 11
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 9
              }
            }
          }
        }
      }
    },
    "baseline": {
      "all": {
        "n": 56,
        "correct": 0,
        "wrong": 0,
        "review": 56
      },
      "shift": {
        "n": 14,
        "correct": 0,
        "wrong": 0,
        "review": 14
      },
      "combined": {
        "n": 14,
        "correct": 0,
        "wrong": 0,
        "review": 14
      },
      "lowContrast": {
        "n": 14,
        "correct": 0,
        "wrong": 0,
        "review": 14
      },
      "shadow": {
        "n": 14,
        "correct": 0,
        "wrong": 0,
        "review": 14
      }
    }
  },
  "estimated": {
    "train": 84,
    "cal": 84,
    "test": 56,
    "models": {
      "sre": {
        "tc": 0.5,
        "ts": 1,
        "all": {
          "n": 56,
          "nll": 0.7515,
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
              "correct": 30,
              "wrong": 0,
              "review": 26,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 6
            },
            "0.99": {
              "correct": 21,
              "wrong": 0,
              "review": 35,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 6
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.7476,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2575,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.4715,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.5295,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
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
          "nll": 0.2002,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.95": {
              "correct": 28,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 20,
              "wrong": 0,
              "review": 36,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.1246,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2479,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.3618,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.0666,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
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
          "nll": 0.3452,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 33,
              "wrong": 0,
              "review": 23,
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
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 25,
              "wrong": 0,
              "review": 31,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.377,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2693,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.4714,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.263,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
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
          "nll": 0.8937,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 36,
              "wrong": 0,
              "review": 20,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 12
            },
            "0.95": {
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 11
            },
            "0.99": {
              "correct": 25,
              "wrong": 0,
              "review": 31,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 8
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 1.4484,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2015,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.1304,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.95": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.7944,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      },
      "mixture": {
        "all": {
          "n": 56,
          "nll": 0.3047,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 31,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.95": {
              "correct": 24,
              "wrong": 0,
              "review": 32,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 15,
              "wrong": 0,
              "review": 41,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.2621,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2445,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.5218,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.1905,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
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
          "nll": 0.2866,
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
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            },
            "0.99": {
              "correct": 25,
              "wrong": 0,
              "review": 31,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 4
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.2803,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.1824,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.5152,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.1684,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      }
    },
    "baseline": {
      "all": {
        "n": 56,
        "correct": 18,
        "wrong": 0,
        "review": 38
      },
      "shift": {
        "n": 14,
        "correct": 5,
        "wrong": 0,
        "review": 9
      },
      "combined": {
        "n": 14,
        "correct": 6,
        "wrong": 0,
        "review": 8
      },
      "lowContrast": {
        "n": 14,
        "correct": 3,
        "wrong": 0,
        "review": 11
      },
      "shadow": {
        "n": 14,
        "correct": 4,
        "wrong": 0,
        "review": 10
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
          "nll": 0.8102,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 7
            },
            "0.95": {
              "correct": 30,
              "wrong": 0,
              "review": 26,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 7
            },
            "0.99": {
              "correct": 21,
              "wrong": 0,
              "review": 35,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 6
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 1.0816,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2731,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.467,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.4189,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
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
          "nll": 0.1973,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 32,
              "wrong": 0,
              "review": 24,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.95": {
              "correct": 28,
              "wrong": 0,
              "review": 28,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 20,
              "wrong": 0,
              "review": 36,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.1221,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2413,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.3675,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.0581,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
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
          "nll": 0.3403,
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
              "correct": 29,
              "wrong": 0,
              "review": 27,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 25,
              "wrong": 0,
              "review": 31,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.3973,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2675,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.4691,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.2274,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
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
          "nll": 0.835,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 36,
              "wrong": 0,
              "review": 20,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 10
            },
            "0.95": {
              "correct": 33,
              "wrong": 0,
              "review": 23,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 9
            },
            "0.99": {
              "correct": 26,
              "wrong": 0,
              "review": 30,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 9
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 1.6068,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 4
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.2305,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 1.1275,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.95": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              },
              "0.99": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 3
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.375,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 2
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      },
      "mixture": {
        "all": {
          "n": 56,
          "nll": 0.3109,
          "choiceCorrect": 40,
          "choiceN": 40,
          "cutoffs": {
            "0.9": {
              "correct": 31,
              "wrong": 0,
              "review": 25,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.95": {
              "correct": 25,
              "wrong": 0,
              "review": 31,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 3
            },
            "0.99": {
              "correct": 17,
              "wrong": 0,
              "review": 39,
              "falseBlank": 0,
              "falseSingle": 0,
              "exceptionsFlagged": 2
            }
          }
        },
        "byCondition": {
          "shift": {
            "n": 14,
            "nll": 0.3081,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.246,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.5228,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              },
              "0.99": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 0
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.1666,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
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
          "nll": 0.2925,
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
              "correct": 33,
              "wrong": 0,
              "review": 23,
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
            "n": 14,
            "nll": 0.3337,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 7,
                "wrong": 0,
                "review": 7,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "combined": {
            "n": 14,
            "nll": 0.1867,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 6,
                "wrong": 0,
                "review": 8,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "lowContrast": {
            "n": 14,
            "nll": 0.5161,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          },
          "shadow": {
            "n": 14,
            "nll": 0.1336,
            "choiceCorrect": 10,
            "choiceN": 10,
            "cutoffs": {
              "0.9": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              },
              "0.99": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionsFlagged": 1
              }
            }
          }
        }
      }
    },
    "baseline": {
      "all": {
        "n": 56,
        "correct": 18,
        "wrong": 0,
        "review": 38
      },
      "shift": {
        "n": 14,
        "correct": 5,
        "wrong": 0,
        "review": 9
      },
      "combined": {
        "n": 14,
        "correct": 5,
        "wrong": 0,
        "review": 9
      },
      "lowContrast": {
        "n": 14,
        "correct": 4,
        "wrong": 0,
        "review": 10
      },
      "shadow": {
        "n": 14,
        "correct": 4,
        "wrong": 0,
        "review": 10
      }
    }
  }
}
```
