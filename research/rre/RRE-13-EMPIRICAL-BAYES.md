# RRE empirical-Bayes sheet response priors

The second numerical layout showed 45/100 correct with 55 reviews, zero confident wrong. Many reviews were genuinely blank positions. Instead of hardcoding a response frequency or simply lowering every threshold, compute each response's likelihood under blank, single and double-mark states, marginalizing a common local residual offset, and use EM to estimate the class proportions for the sheet with Dirichlet-style pseudocount regularization. This is actual finite-mixture EM for the class prior; geometry remains V4. Compare fixed class-specific decision costs and two null-noise floors, without selecting a production threshold. The first four stress seeds were development, the remaining four additional previously generated seeds; not independently blinded. Different-layout results from run 8 become characterization, not untouched holdout after this experiment.
[
  {
    "seed": 1111,
    "level": 0.5,
    "original": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1947862953810305,
        0.6986132480899296,
        0.10660045652904057
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1947862953810305,
        0.6986132480899296,
        0.10660045652904057
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 27,
      "wrong": 0,
      "review": 3,
      "correctSingle": 21,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1879016566867261,
        0.7082711962264051,
        0.10382714708686877
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 24,
      "wrong": 0,
      "review": 6,
      "correctSingle": 21,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1879016566867261,
        0.7082711962264051,
        0.10382714708686877
      ]
    }
  },
  {
    "seed": 2222,
    "level": 1,
    "original": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 17,
      "correctBlank": 1,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.2096241317593054,
        0.683512179681743,
        0.10686368855895129
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.2096241317593054,
        0.683512179681743,
        0.10686368855895129
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 26,
      "wrong": 0,
      "review": 4,
      "correctSingle": 20,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1883145460949416,
        0.7073871956081889,
        0.10429825829686866
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 23,
      "wrong": 0,
      "review": 7,
      "correctSingle": 20,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1883145460949416,
        0.7073871956081889,
        0.10429825829686866
      ]
    }
  },
  {
    "seed": 3333,
    "level": 1.5,
    "original": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.21286940227627305,
        0.6800859399148679,
        0.10704465780885836
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.21286940227627305,
        0.6800859399148679,
        0.10704465780885836
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 25,
      "wrong": 0,
      "review": 5,
      "correctSingle": 19,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1707814570833743,
        0.724750007076446,
        0.1044685358401794
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.1707814570833743,
        0.724750007076446,
        0.1044685358401794
      ]
    }
  },
  {
    "seed": 4444,
    "level": 2,
    "original": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 16,
      "correctBlank": 1,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.20593271152371412,
        0.6866860785143162,
        0.10738120996196887
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.20593271152371412,
        0.6866860785143162,
        0.10738120996196887
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 26,
      "wrong": 0,
      "review": 4,
      "correctSingle": 19,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19039586344401152,
        0.7047246923279724,
        0.10487944422801598
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19039586344401152,
        0.7047246923279724,
        0.10487944422801598
      ]
    }
  },
  {
    "seed": 5671,
    "level": 0.8,
    "original": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 16,
      "correctBlank": 2,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.23959654992995524,
        0.6535633429161471,
        0.10684010715389718
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.23959654992995524,
        0.6535633429161471,
        0.10684010715389718
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 24,
      "wrong": 0,
      "review": 6,
      "correctSingle": 18,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.18894690254770874,
        0.7068373902832287,
        0.10421570716906225
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.18894690254770874,
        0.7068373902832287,
        0.10421570716906225
      ]
    }
  },
  {
    "seed": 6782,
    "level": 1.25,
    "original": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 16,
      "correctBlank": 1,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.21738828798386953,
        0.6756193809104657,
        0.10699233110566449
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 19,
      "wrong": 0,
      "review": 11,
      "correctSingle": 16,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.21738828798386953,
        0.6756193809104657,
        0.10699233110566449
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 26,
      "wrong": 0,
      "review": 4,
      "correctSingle": 19,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.18937844639885648,
        0.706253007027306,
        0.10436854657383762
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.18937844639885648,
        0.706253007027306,
        0.10436854657383762
      ]
    }
  },
  {
    "seed": 7893,
    "level": 1.75,
    "original": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 14,
      "wrong": 0,
      "review": 16,
      "correctSingle": 11,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.20929214560125942,
        0.6771926732639871,
        0.11351518113475335
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 14,
      "wrong": 0,
      "review": 16,
      "correctSingle": 11,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.20929214560125942,
        0.6771926732639871,
        0.11351518113475335
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 14,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19057884222080315,
        0.6644788553783447,
        0.1449423024008521
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 17,
      "wrong": 0,
      "review": 13,
      "correctSingle": 14,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19057884222080315,
        0.6644788553783447,
        0.1449423024008521
      ]
    }
  },
  {
    "seed": 9014,
    "level": 2,
    "original": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "s0.026b0.9": {
      "total": 30,
      "correct": 17,
      "wrong": 0,
      "review": 13,
      "correctSingle": 14,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19342092473086903,
        0.6988653085762185,
        0.10771376669291213
      ]
    },
    "s0.026b0.95": {
      "total": 30,
      "correct": 17,
      "wrong": 0,
      "review": 13,
      "correctSingle": 14,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.19342092473086903,
        0.6988653085762185,
        0.10771376669291213
      ]
    },
    "s0.018b0.9": {
      "total": 30,
      "correct": 24,
      "wrong": 0,
      "review": 6,
      "correctSingle": 18,
      "correctBlank": 3,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.16907009922976257,
        0.7255857209472479,
        0.10534417982298969
      ]
    },
    "s0.018b0.95": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3,
      "weights": [
        0.16907009922976257,
        0.7255857209472479,
        0.10534417982298969
      ]
    }
  }
]

No product selection, no real-photo qualification.
