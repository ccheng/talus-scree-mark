# RRE-23f — Residual probability-mass decision certificates

Post-hoc same actual-feature control as RRE-23F-EXACT-IMAGE-INTEGRATION.md. Sort 169 discrete candidates descending by supplied probability; accumulate unnormalized response probability sums. For each class the exact sum lies in [partial, partial+remaining probability mass]. Accept only when a permitted class lower bound reaches threshold; certify review when every permitted class upper bound falls below threshold. Multiple/exception not automatically accepted. Threshold >.5 ensures uniqueness. Exact comparison and interval containment asserted for all classes, all six fixed augmented model configurations, three prescribed pose distributions and three cutoffs (.90,.95,.99). Two distinct response groups, same raster; no physical pose calibration or qualification. Counts are simulated evaluation calls from already computed exact conditional distributions, not measured runtime speed; sharedPoseCount is maximum of the two per-group prefix lengths, so counts shared pose evaluation when both groups extracted together. Proof conditional on normalized supplied weights, complete discrete support and normalized conditional predictions. No claim that exact posterior itself is correct. Two elementary hand-calculated controls passed.

```json
{
  "narrow": {
    "groups": 2,
    "models": {
      "sre": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 12,
              "full": 169,
              "mass": 0.9104630086617647,
              "remaining": 0.08953699133823534
            }
          ],
          "totalEvaluated": 13,
          "totalFull": 338,
          "sharedPoseCount": 12
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 16,
              "full": 169,
              "mass": 0.9604054306089611,
              "remaining": 0.03959456939103889
            }
          ],
          "totalEvaluated": 17,
          "totalFull": 338,
          "sharedPoseCount": 16
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 25,
              "full": 169,
              "mass": 0.9915721795569553,
              "remaining": 0.008427820443044687
            }
          ],
          "totalEvaluated": 26,
          "totalFull": 338,
          "sharedPoseCount": 25
        }
      },
      "cpas": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 12,
              "full": 169,
              "mass": 0.9104630086617647,
              "remaining": 0.08953699133823534
            }
          ],
          "totalEvaluated": 13,
          "totalFull": 338,
          "sharedPoseCount": 12
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 15,
              "full": 169,
              "mass": 0.9520734038877859,
              "remaining": 0.04792659611221406
            }
          ],
          "totalEvaluated": 16,
          "totalFull": 338,
          "sharedPoseCount": 15
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 25,
              "full": 169,
              "mass": 0.9915721795569553,
              "remaining": 0.008427820443044687
            }
          ],
          "totalEvaluated": 26,
          "totalFull": 338,
          "sharedPoseCount": 25
        }
      },
      "joint": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 12,
              "full": 169,
              "mass": 0.9104630086617647,
              "remaining": 0.08953699133823534
            }
          ],
          "totalEvaluated": 13,
          "totalFull": 338,
          "sharedPoseCount": 12
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 15,
              "full": 169,
              "mass": 0.9520734038877859,
              "remaining": 0.04792659611221406
            }
          ],
          "totalEvaluated": 16,
          "totalFull": 338,
          "sharedPoseCount": 15
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 25,
              "full": 169,
              "mass": 0.9915721795569553,
              "remaining": 0.008427820443044687
            }
          ],
          "totalEvaluated": 26,
          "totalFull": 338,
          "sharedPoseCount": 25
        }
      },
      "jointANN": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 14,
              "full": 169,
              "mass": 0.9400063719496934,
              "remaining": 0.05999362805030661
            }
          ],
          "totalEvaluated": 15,
          "totalFull": 338,
          "sharedPoseCount": 14
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 23,
              "full": 169,
              "mass": 0.9874739687741408,
              "remaining": 0.012526031225859158
            }
          ],
          "totalEvaluated": 24,
          "totalFull": 338,
          "sharedPoseCount": 23
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.44634555923148544,
              "remaining": 0.5536544407685146
            }
          ],
          "totalEvaluated": 4,
          "totalFull": 338,
          "sharedPoseCount": 3
        }
      },
      "mixture": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 12,
              "full": 169,
              "mass": 0.9104630086617647,
              "remaining": 0.08953699133823534
            }
          ],
          "totalEvaluated": 13,
          "totalFull": 338,
          "sharedPoseCount": 12
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 16,
              "full": 169,
              "mass": 0.9604054306089611,
              "remaining": 0.03959456939103889
            }
          ],
          "totalEvaluated": 17,
          "totalFull": 338,
          "sharedPoseCount": 16
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 28,
              "full": 169,
              "mass": 0.9955577123739385,
              "remaining": 0.00444228762606147
            }
          ],
          "totalEvaluated": 29,
          "totalFull": 338,
          "sharedPoseCount": 28
        }
      },
      "geometric": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 12,
              "full": 169,
              "mass": 0.9104630086617647,
              "remaining": 0.08953699133823534
            }
          ],
          "totalEvaluated": 13,
          "totalFull": 338,
          "sharedPoseCount": 12
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 15,
              "full": 169,
              "mass": 0.9520734038877859,
              "remaining": 0.04792659611221406
            }
          ],
          "totalEvaluated": 16,
          "totalFull": 338,
          "sharedPoseCount": 15
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.16126834125276415,
              "remaining": 0.8387316587472359
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 25,
              "full": 169,
              "mass": 0.9915721795569553,
              "remaining": 0.008427820443044687
            }
          ],
          "totalEvaluated": 26,
          "totalFull": 338,
          "sharedPoseCount": 25
        }
      }
    }
  },
  "broad": {
    "groups": 2,
    "models": {
      "sre": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 96,
              "full": 169,
              "mass": 0.9682428444111162,
              "remaining": 0.03175715558888348
            }
          ],
          "totalEvaluated": 100,
          "totalFull": 338,
          "sharedPoseCount": 96
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 63,
              "full": 169,
              "mass": 0.8574809378323422,
              "remaining": 0.14251906216765742
            }
          ],
          "totalEvaluated": 65,
          "totalFull": 338,
          "sharedPoseCount": 63
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 19,
              "full": 169,
              "mass": 0.4110708400262931,
              "remaining": 0.5889291599737065
            }
          ],
          "totalEvaluated": 20,
          "totalFull": 338,
          "sharedPoseCount": 19
        }
      },
      "cpas": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 88,
              "full": 169,
              "mass": 0.9514737634522186,
              "remaining": 0.0485262365477811
            }
          ],
          "totalEvaluated": 92,
          "totalFull": 338,
          "sharedPoseCount": 88
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 60,
              "full": 169,
              "mass": 0.8405343745885134,
              "remaining": 0.15946562541148623
            }
          ],
          "totalEvaluated": 62,
          "totalFull": 338,
          "sharedPoseCount": 60
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 39,
              "full": 169,
              "mass": 0.6745751603038741,
              "remaining": 0.32542483969612557
            }
          ],
          "totalEvaluated": 40,
          "totalFull": 338,
          "sharedPoseCount": 39
        }
      },
      "joint": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 73,
              "full": 169,
              "mass": 0.9051151366106237,
              "remaining": 0.09488486338937596
            }
          ],
          "totalEvaluated": 77,
          "totalFull": 338,
          "sharedPoseCount": 73
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 54,
              "full": 169,
              "mass": 0.8041791540774232,
              "remaining": 0.19582084592257643
            }
          ],
          "totalEvaluated": 56,
          "totalFull": 338,
          "sharedPoseCount": 54
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 41,
              "full": 169,
              "mass": 0.6937308531246187,
              "remaining": 0.306269146875381
            }
          ],
          "totalEvaluated": 42,
          "totalFull": 338,
          "sharedPoseCount": 41
        }
      },
      "jointANN": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 36,
              "full": 169,
              "mass": 0.6439346682641796,
              "remaining": 0.3560653317358201
            }
          ],
          "totalEvaluated": 40,
          "totalFull": 338,
          "sharedPoseCount": 36
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 27,
              "full": 169,
              "mass": 0.5338197159667871,
              "remaining": 0.46618028403321254
            }
          ],
          "totalEvaluated": 29,
          "totalFull": 338,
          "sharedPoseCount": 27
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 13,
              "full": 169,
              "mass": 0.30394804279902937,
              "remaining": 0.6960519572009702
            }
          ],
          "totalEvaluated": 14,
          "totalFull": 338,
          "sharedPoseCount": 13
        }
      },
      "mixture": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 92,
              "full": 169,
              "mass": 0.9603380911567669,
              "remaining": 0.03966190884323273
            }
          ],
          "totalEvaluated": 96,
          "totalFull": 338,
          "sharedPoseCount": 92
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 62,
              "full": 169,
              "mass": 0.8518320834177326,
              "remaining": 0.14816791658226702
            }
          ],
          "totalEvaluated": 64,
          "totalFull": 338,
          "sharedPoseCount": 62
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 34,
              "full": 169,
              "mass": 0.6226788226271356,
              "remaining": 0.3773211773728641
            }
          ],
          "totalEvaluated": 35,
          "totalFull": 338,
          "sharedPoseCount": 34
        }
      },
      "geometric": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 4,
              "full": 169,
              "mass": 0.10498433269137332,
              "remaining": 0.8950156673086264
            },
            {
              "id": "16/N1S1",
              "decision": 9,
              "evaluated": 109,
              "full": 169,
              "mass": 0.9840812661760941,
              "remaining": 0.015918733823905518
            }
          ],
          "totalEvaluated": 113,
          "totalFull": 338,
          "sharedPoseCount": 109
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.05291209471801843,
              "remaining": 0.9470879052819813
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 76,
              "full": 169,
              "mass": 0.9164776504028225,
              "remaining": 0.08352234959717719
            }
          ],
          "totalEvaluated": 78,
          "totalFull": 338,
          "sharedPoseCount": 76
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.026667691222831455,
              "remaining": 0.9733323087771683
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 48,
              "full": 169,
              "mass": 0.7580940488050585,
              "remaining": 0.24190595119494118
            }
          ],
          "totalEvaluated": 49,
          "totalFull": 338,
          "sharedPoseCount": 48
        }
      }
    }
  },
  "bimodal": {
    "groups": 2,
    "models": {
      "sre": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 6,
              "full": 169,
              "mass": 0.5250057703719357,
              "remaining": 0.47499422962806415
            }
          ],
          "totalEvaluated": 8,
          "totalFull": 338,
          "sharedPoseCount": 6
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      },
      "cpas": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.2765112224607469,
              "remaining": 0.723488777539253
            }
          ],
          "totalEvaluated": 5,
          "totalFull": 338,
          "sharedPoseCount": 3
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      },
      "joint": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.2765112224607469,
              "remaining": 0.723488777539253
            }
          ],
          "totalEvaluated": 5,
          "totalFull": 338,
          "sharedPoseCount": 3
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      },
      "jointANN": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.2765112224607469,
              "remaining": 0.723488777539253
            }
          ],
          "totalEvaluated": 5,
          "totalFull": 338,
          "sharedPoseCount": 3
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      },
      "mixture": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.2765112224607469,
              "remaining": 0.723488777539253
            }
          ],
          "totalEvaluated": 5,
          "totalFull": 338,
          "sharedPoseCount": 3
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      },
      "geometric": {
        "0.9": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 3,
              "full": 169,
              "mass": 0.2765112224607469,
              "remaining": 0.723488777539253
            }
          ],
          "totalEvaluated": 5,
          "totalFull": 338,
          "sharedPoseCount": 3
        },
        "0.95": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        },
        "0.99": {
          "items": [
            {
              "id": "16/M1",
              "decision": -1,
              "evaluated": 1,
              "full": 169,
              "mass": 0.09683985324517454,
              "remaining": 0.9031601467548254
            },
            {
              "id": "16/N1S1",
              "decision": -1,
              "evaluated": 2,
              "full": 169,
              "mass": 0.1936797064903487,
              "remaining": 0.8063202935096512
            }
          ],
          "totalEvaluated": 3,
          "totalFull": 338,
          "sharedPoseCount": 2
        }
      }
    }
  }
}
```
