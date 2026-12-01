# RRE-23f — Weighted pose quadrature development experiment

Reuses previous four translation test sheets as DEVELOPMENT, not independent holdout. Fixed pose and response training/calibration. Weighted five-node centroid approximation of 169-candidate pose distribution, all mass retained, geometric quantization RMSE .288–.374 px (not a bound on recognition error). For each sheet, actual SRE and CPAS feature extraction at posterior mean and each of five weighted representative poses; response probabilities averaged, not logits or decisions. All 74 CPAS features retained, prior fixed subset used. 56 response groups, 336 pose-specific group observations; same truth/raster across nodes. Original SRE and CPAS evidence from pinned source. This is conditional correct document, small translation only, no calibrated distribution or full-sheet joint inference. No changes to model training or thresholds. Distinguish actual multiple from falsely inferred exception. No independent reserve, runtime/device cost not measured; five nodes require approximately five times the response extraction calls versus one mean pose. Bimodal two-point and marginal probability sanity check executed. No comparison against exact 169-node marginal yet.

```json
{
  "groups": 56,
  "models": {
    "sre": {
      "mean": {
        "n": 56,
        "nll": 0.7515219078707585,
        "meanExceptionTrueSingle": 0.1791240577779206,
        "meanExceptionMultiple": 0.999944092498749,
        "cutoffs": {
          "0.9": {
            "correct": 31,
            "wrong": 0,
            "review": 25,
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
            "exceptionFalse": 2
          },
          "0.99": {
            "correct": 21,
            "wrong": 0,
            "review": 35,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 2
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.6629548867162542,
        "meanExceptionTrueSingle": 0.2106279184340226,
        "meanExceptionMultiple": 0.9999558615678542,
        "cutoffs": {
          "0.9": {
            "correct": 27,
            "wrong": 0,
            "review": 29,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 2
          },
          "0.95": {
            "correct": 24,
            "wrong": 0,
            "review": 32,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 1
          },
          "0.99": {
            "correct": 16,
            "wrong": 0,
            "review": 40,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          }
        }
      },
      "meanPoseDisagreement": 0.12079108260900775,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 0.7475731693857703,
            "meanExceptionTrueSingle": 0.13480282464590593,
            "meanExceptionMultiple": 0.9999870265956654,
            "cutoffs": {
              "0.9": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 1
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
            "nll": 0.8154112641249271,
            "meanExceptionTrueSingle": 0.21909730424347124,
            "meanExceptionMultiple": 0.999988901579629,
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
            "nll": 0.2574814257229684,
            "meanExceptionTrueSingle": 0.06039806005751851,
            "meanExceptionMultiple": 0.9999992275287576,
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
            "nll": 0.4034074362297237,
            "meanExceptionTrueSingle": 0.14125251692339813,
            "meanExceptionMultiple": 0.9999981451345067,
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
        "lowContrast": {
          "mean": {
            "n": 14,
            "nll": 1.4715194670359115,
            "meanExceptionTrueSingle": 0.41751924467853224,
            "meanExceptionMultiple": 0.9997907832906121,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 2
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 2
              },
              "0.99": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 2
              }
            }
          },
          "marginal": {
            "n": 14,
            "nll": 1.0629146743552431,
            "meanExceptionTrueSingle": 0.40910940291266984,
            "meanExceptionMultiple": 0.9998370504792291,
            "cutoffs": {
              "0.9": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 2
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 1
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
        },
        "shadow": {
          "mean": {
            "n": 14,
            "nll": 0.5295135693383842,
            "meanExceptionTrueSingle": 0.10377610172972569,
            "meanExceptionMultiple": 0.9999993325799608,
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
            "nll": 0.37008617215512285,
            "meanExceptionTrueSingle": 0.07305244965655106,
            "meanExceptionMultiple": 0.9999993490780522,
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
    "cpas": {
      "mean": {
        "n": 56,
        "nll": 0.2002013225322287,
        "meanExceptionTrueSingle": 0.014280448794676904,
        "meanExceptionMultiple": 0.8753906914394094,
        "cutoffs": {
          "0.9": {
            "correct": 32,
            "wrong": 0,
            "review": 24,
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
            "exceptionTrue": 3,
            "exceptionFalse": 0
          },
          "0.99": {
            "correct": 20,
            "wrong": 0,
            "review": 36,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 2,
            "exceptionFalse": 0
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.2875596500445465,
        "meanExceptionTrueSingle": 0.07031395052072435,
        "meanExceptionMultiple": 0.8684790074468858,
        "cutoffs": {
          "0.9": {
            "correct": 22,
            "wrong": 0,
            "review": 34,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 3,
            "exceptionFalse": 0
          },
          "0.95": {
            "correct": 15,
            "wrong": 0,
            "review": 41,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 3,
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
      "meanPoseDisagreement": 0.09315634382641798,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 0.12459559645473448,
            "meanExceptionTrueSingle": 0.006565824462429022,
            "meanExceptionMultiple": 0.9985049244523002,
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
            "nll": 0.24158261824785204,
            "meanExceptionTrueSingle": 0.07641984546179414,
            "meanExceptionMultiple": 0.9991464298692848,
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
        "combined": {
          "mean": {
            "n": 14,
            "nll": 0.24786134678419466,
            "meanExceptionTrueSingle": 0.018448456347687364,
            "meanExceptionMultiple": 0.9759493177763343,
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
            "nll": 0.31169606480366735,
            "meanExceptionTrueSingle": 0.056668411710641034,
            "meanExceptionMultiple": 0.9595374979106399,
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
                "correct": 5,
                "wrong": 0,
                "review": 9,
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
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          }
        },
        "lowContrast": {
          "mean": {
            "n": 14,
            "nll": 0.36176001373193106,
            "meanExceptionTrueSingle": 0.026331369623969918,
            "meanExceptionMultiple": 0.5271110482557864,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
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
          },
          "marginal": {
            "n": 14,
            "nll": 0.41782232722619944,
            "meanExceptionTrueSingle": 0.05789469851156788,
            "meanExceptionMultiple": 0.5152346033287516,
            "cutoffs": {
              "0.9": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 0,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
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
            "nll": 0.06658833315805424,
            "meanExceptionTrueSingle": 0.005776144744621287,
            "meanExceptionMultiple": 0.9999974752732168,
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
            "nll": 0.17913758990046658,
            "meanExceptionTrueSingle": 0.09027284639889432,
            "meanExceptionMultiple": 0.9999974986788667,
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
        }
      }
    },
    "joint": {
      "mean": {
        "n": 56,
        "nll": 0.34516557067283776,
        "meanExceptionTrueSingle": 0.060272434003426245,
        "meanExceptionMultiple": 0.9842122210653073,
        "cutoffs": {
          "0.9": {
            "correct": 33,
            "wrong": 0,
            "review": 23,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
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
            "correct": 25,
            "wrong": 0,
            "review": 31,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 3,
            "exceptionFalse": 0
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.4542617341117335,
        "meanExceptionTrueSingle": 0.10694017828695634,
        "meanExceptionMultiple": 0.9857558661537145,
        "cutoffs": {
          "0.9": {
            "correct": 28,
            "wrong": 0,
            "review": 28,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          },
          "0.95": {
            "correct": 23,
            "wrong": 0,
            "review": 33,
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
            "exceptionTrue": 3,
            "exceptionFalse": 0
          }
        }
      },
      "meanPoseDisagreement": 0.08189259811951731,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 0.3769836987048219,
            "meanExceptionTrueSingle": 0.022607208823731705,
            "meanExceptionMultiple": 0.9910139364784358,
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
            "nll": 0.5447454704604552,
            "meanExceptionTrueSingle": 0.06645955175229425,
            "meanExceptionMultiple": 0.9933507224410519,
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
        "combined": {
          "mean": {
            "n": 14,
            "nll": 0.26930178726565845,
            "meanExceptionTrueSingle": 0.028728224481574454,
            "meanExceptionMultiple": 0.9985775093043273,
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
            "nll": 0.37573327260857653,
            "meanExceptionTrueSingle": 0.08055561233894964,
            "meanExceptionMultiple": 0.9980559978817813,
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
        "lowContrast": {
          "mean": {
            "n": 14,
            "nll": 0.4713772070862076,
            "meanExceptionTrueSingle": 0.17530307701630887,
            "meanExceptionMultiple": 0.9478140704057078,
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
                "correct": 2,
                "wrong": 0,
                "review": 12,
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
            "nll": 0.5589385540063188,
            "meanExceptionTrueSingle": 0.23971822460510225,
            "meanExceptionMultiple": 0.9522342285479668,
            "cutoffs": {
              "0.9": {
                "correct": 2,
                "wrong": 0,
                "review": 12,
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
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          }
        },
        "shadow": {
          "mean": {
            "n": 14,
            "nll": 0.2629995896346634,
            "meanExceptionTrueSingle": 0.01445122569208999,
            "meanExceptionMultiple": 0.9994433680727586,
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
            "nll": 0.3376296393715836,
            "meanExceptionTrueSingle": 0.04102732445147929,
            "meanExceptionMultiple": 0.9993825157440577,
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
          }
        }
      }
    },
    "jointANN": {
      "mean": {
        "n": 56,
        "nll": 0.8936697694027084,
        "meanExceptionTrueSingle": 0.16585115187808327,
        "meanExceptionMultiple": 0.9999124471416021,
        "cutoffs": {
          "0.9": {
            "correct": 36,
            "wrong": 0,
            "review": 20,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 8
          },
          "0.95": {
            "correct": 32,
            "wrong": 0,
            "review": 24,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 7
          },
          "0.99": {
            "correct": 25,
            "wrong": 0,
            "review": 31,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 4
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.8996566925980727,
        "meanExceptionTrueSingle": 0.22464764397042555,
        "meanExceptionMultiple": 0.9998971095823377,
        "cutoffs": {
          "0.9": {
            "correct": 23,
            "wrong": 0,
            "review": 33,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 8
          },
          "0.95": {
            "correct": 20,
            "wrong": 0,
            "review": 36,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 6
          },
          "0.99": {
            "correct": 20,
            "wrong": 0,
            "review": 36,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 3
          }
        }
      },
      "meanPoseDisagreement": 0.09357806970801326,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 1.4484282409211673,
            "meanExceptionTrueSingle": 0.11457822889021355,
            "meanExceptionMultiple": 0.9996867676724435,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 3
              },
              "0.95": {
                "correct": 8,
                "wrong": 0,
                "review": 6,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 3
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
            "nll": 1.5880545125543422,
            "meanExceptionTrueSingle": 0.1855110037416186,
            "meanExceptionMultiple": 0.9996325966520027,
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
            "nll": 0.20146006511787912,
            "meanExceptionTrueSingle": 0.08803819427448915,
            "meanExceptionMultiple": 0.9999956740093358,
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
            "nll": 0.38309418777461685,
            "meanExceptionTrueSingle": 0.1737326704358145,
            "meanExceptionMultiple": 0.9999933432730346,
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
            "nll": 1.1304002584128787,
            "meanExceptionTrueSingle": 0.35301758971627384,
            "meanExceptionMultiple": 0.9999854569270185,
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
                "exceptionFalse": 2
              }
            }
          },
          "marginal": {
            "n": 14,
            "nll": 0.9299058424636083,
            "meanExceptionTrueSingle": 0.387708502464213,
            "meanExceptionMultiple": 0.9999872975817238,
            "cutoffs": {
              "0.9": {
                "correct": 5,
                "wrong": 0,
                "review": 9,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 2
              },
              "0.95": {
                "correct": 4,
                "wrong": 0,
                "review": 10,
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
        },
        "shadow": {
          "mean": {
            "n": 14,
            "nll": 0.7943905131589085,
            "meanExceptionTrueSingle": 0.10777059463135655,
            "meanExceptionMultiple": 0.9999818899576106,
            "cutoffs": {
              "0.9": {
                "correct": 10,
                "wrong": 0,
                "review": 4,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 3
              },
              "0.95": {
                "correct": 9,
                "wrong": 0,
                "review": 5,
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
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 14,
            "nll": 0.6975722275997229,
            "meanExceptionTrueSingle": 0.15163839924005623,
            "meanExceptionMultiple": 0.9999752008225896,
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
                "correct": 4,
                "wrong": 0,
                "review": 10,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 1,
                "exceptionFalse": 1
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
    "mixture": {
      "mean": {
        "n": 56,
        "nll": 0.30472803251189085,
        "meanExceptionTrueSingle": 0.09670225328629875,
        "meanExceptionMultiple": 0.9376673919690792,
        "cutoffs": {
          "0.9": {
            "correct": 31,
            "wrong": 0,
            "review": 25,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 3,
            "exceptionFalse": 0
          },
          "0.95": {
            "correct": 24,
            "wrong": 0,
            "review": 32,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 3,
            "exceptionFalse": 0
          },
          "0.99": {
            "correct": 15,
            "wrong": 0,
            "review": 41,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 2,
            "exceptionFalse": 0
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.3801919037675496,
        "meanExceptionTrueSingle": 0.1404709344773734,
        "meanExceptionMultiple": 0.9342174345073702,
        "cutoffs": {
          "0.9": {
            "correct": 26,
            "wrong": 0,
            "review": 30,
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
            "exceptionTrue": 3,
            "exceptionFalse": 0
          },
          "0.99": {
            "correct": 9,
            "wrong": 0,
            "review": 47,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 2,
            "exceptionFalse": 0
          }
        }
      },
      "meanPoseDisagreement": 0.09286523772724009,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 0.26208778118797993,
            "meanExceptionTrueSingle": 0.07068432455416747,
            "meanExceptionMultiple": 0.9992459755239829,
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
            "nll": 0.39160253414487217,
            "meanExceptionTrueSingle": 0.1477585748526327,
            "meanExceptionMultiple": 0.999567665724457,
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
            "nll": 0.24448462629838755,
            "meanExceptionTrueSingle": 0.03942325820260294,
            "meanExceptionMultiple": 0.987974272652546,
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
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          },
          "marginal": {
            "n": 14,
            "nll": 0.3437972743067662,
            "meanExceptionTrueSingle": 0.09896046431701958,
            "meanExceptionMultiple": 0.9797678215225735,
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
                "correct": 5,
                "wrong": 0,
                "review": 9,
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
                "exceptionTrue": 0,
                "exceptionFalse": 0
              }
            }
          }
        },
        "lowContrast": {
          "mean": {
            "n": 14,
            "nll": 0.5218205452403891,
            "meanExceptionTrueSingle": 0.2219253071512511,
            "meanExceptionMultiple": 0.7634509157731992,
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
                "correct": 0,
                "wrong": 0,
                "review": 14,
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
            "nll": 0.5458975937125269,
            "meanExceptionTrueSingle": 0.23350205071211888,
            "meanExceptionMultiple": 0.7575358269039904,
            "cutoffs": {
              "0.9": {
                "correct": 3,
                "wrong": 0,
                "review": 11,
                "falseBlank": 0,
                "falseSingle": 0,
                "exceptionTrue": 0,
                "exceptionFalse": 0
              },
              "0.95": {
                "correct": 0,
                "wrong": 0,
                "review": 14,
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
            "nll": 0.19051917732080637,
            "meanExceptionTrueSingle": 0.05477612323717349,
            "meanExceptionMultiple": 0.9999984039265888,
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
          },
          "marginal": {
            "n": 14,
            "nll": 0.23947021290603251,
            "meanExceptionTrueSingle": 0.08166264802772269,
            "meanExceptionMultiple": 0.9999984238784595,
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
    "geometric": {
      "mean": {
        "n": 56,
        "nll": 0.2865883273613501,
        "meanExceptionTrueSingle": 0.0705559521728321,
        "meanExceptionMultiple": 0.9977746674734349,
        "cutoffs": {
          "0.9": {
            "correct": 34,
            "wrong": 0,
            "review": 22,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          },
          "0.95": {
            "correct": 32,
            "wrong": 0,
            "review": 24,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          },
          "0.99": {
            "correct": 25,
            "wrong": 0,
            "review": 31,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          }
        }
      },
      "marginal": {
        "n": 56,
        "nll": 0.39829165009395223,
        "meanExceptionTrueSingle": 0.14390590371672235,
        "meanExceptionMultiple": 0.9980130298328463,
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
            "correct": 14,
            "wrong": 0,
            "review": 42,
            "falseBlank": 0,
            "falseSingle": 0,
            "exceptionTrue": 4,
            "exceptionFalse": 0
          }
        }
      },
      "meanPoseDisagreement": 0.10771335334912913,
      "byCondition": {
        "shift": {
          "mean": {
            "n": 14,
            "nll": 0.28031858695903095,
            "meanExceptionTrueSingle": 0.03235280638244194,
            "meanExceptionMultiple": 0.9998607743138469,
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
            "nll": 0.48434827425667937,
            "meanExceptionTrueSingle": 0.13562443633255514,
            "meanExceptionMultiple": 0.9999116404549644,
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
        "combined": {
          "mean": {
            "n": 14,
            "nll": 0.18238335187006655,
            "meanExceptionTrueSingle": 0.024770185579374854,
            "meanExceptionMultiple": 0.9998876706995866,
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
            "nll": 0.30663479569230045,
            "meanExceptionTrueSingle": 0.09222534125346629,
            "meanExceptionMultiple": 0.9998721604717272,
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
        "lowContrast": {
          "mean": {
            "n": 14,
            "nll": 0.5152173686371786,
            "meanExceptionTrueSingle": 0.18729123248317955,
            "meanExceptionMultiple": 0.991351497842658,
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
          },
          "marginal": {
            "n": 14,
            "nll": 0.5749299176418788,
            "meanExceptionTrueSingle": 0.25989464849221544,
            "meanExceptionMultiple": 0.9922695648652952,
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
        },
        "shadow": {
          "mean": {
            "n": 14,
            "nll": 0.168434001979124,
            "meanExceptionTrueSingle": 0.03780958424633214,
            "meanExceptionMultiple": 0.9999987270376481,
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
            "nll": 0.22725361278495007,
            "meanExceptionTrueSingle": 0.08787918878865267,
            "meanExceptionMultiple": 0.9999987535393987,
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
    }
  }
}
```
