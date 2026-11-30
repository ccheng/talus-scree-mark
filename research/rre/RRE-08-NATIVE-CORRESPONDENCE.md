# RRE native coarse correspondence prototype

Pyramid downsampling, distributed high-energy reference patches outside marked regions, normalized intensity and gradient matching, distinctiveness, robust spatially held-out affine correspondence, full-resolution resampling followed by mark-invariant local contour refinement. No Python or external models required by this native JavaScript prototype. Approximate paper rectification still assumed. The broad search is bounded; no device timing or production admission. Exploratory procedural results:
[
  {
    "seed": 837,
    "level": 1,
    "status": "candidate",
    "matches": 64,
    "fit": {
      "m": [
        0.9855572988337442,
        -0.008720413654458137,
        7.718923550185877,
        -0.011875121593896707,
        1.0583902750839282,
        -11.77226345218375
      ],
      "fit": 46,
      "fitInliers": 23,
      "held": 18,
      "heldInliers": 4,
      "medianHeld": 8.626099356677829,
      "coverage": [
        0.8571428571428571,
        0.88
      ]
    },
    "result": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    }
  },
  {
    "seed": 1417,
    "level": 1.2,
    "status": "candidate",
    "matches": 71,
    "fit": {
      "m": [
        0.9772731863834023,
        0.0011854177391070057,
        6.867760578618098,
        -0.02302758903943154,
        1.0587332753610574,
        -11.08257235150478
      ],
      "fit": 43,
      "fitInliers": 20,
      "held": 28,
      "heldInliers": 10,
      "medianHeld": 9.99020369006084,
      "coverage": [
        0.7142857142857143,
        0.86
      ]
    },
    "result": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    }
  },
  {
    "seed": 8321,
    "level": 1.5,
    "status": "candidate",
    "matches": 58,
    "fit": {
      "m": [
        0.9859029183626825,
        -0.016655122252275573,
        10.063462917129637,
        -0.024414527383988496,
        1.069100582242008,
        -12.18167490664257
      ],
      "fit": 39,
      "fitInliers": 18,
      "held": 19,
      "heldInliers": 7,
      "medianHeld": 12.573179047783182,
      "coverage": [
        0.8571428571428571,
        0.68
      ]
    },
    "result": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    }
  }
]

Run independent CER comparison before selecting this as an alternative to SIFT/AKAZE/word shape. The research module is not imported by the app. 
