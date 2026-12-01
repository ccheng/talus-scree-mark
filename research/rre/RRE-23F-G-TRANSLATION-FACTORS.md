# RRE-23f/g — Bounded translation factors

Actual SRE printed landmark enrollment and preserved NCC surfaces, plus actual SRE continuous ring-sector evidence. Declared correct enrolled sheet, upright nominal seed, global translation only. Search ±3 px in each direction at .5 px increments, 169 hypotheses, no binary statistical gate. Five features: mean/median ring contrast and mean/median/distinctiveness-weighted NCC. Center features within sheet across hypotheses; scale from training only. Log-linear pose model fitted by cross entropy against soft truth target (Gaussian width .35 px), regularized gradient descent; compare ring, printed-patch and joint factors. Four training sheets and four fresh test sheets from same procedural renderer, changed subpixel translations; 12 enrolled/observed landmarks each. This is conditional pose inference, not document identity or full registration, and confidence not independently calibrated. Posterior mean and MAP assessed against known synthetic translation. No oracle pose provided to candidate scoring. Test feature and training evidence files committed at six decimal precision. No production changes.

```json
{
  "training": 4,
  "testing": 4,
  "models": {
    "ring": {
      "w": [
        1.9649103163047328,
        1.963024505855972
      ],
      "sd": [
        0.14421625491868656,
        0.1395271858289845
      ],
      "meanMapError": 1.1089660981143727,
      "meanPosteriorError": 0.5286951588460709,
      "withinHalfPixel": 0,
      "rows": [
        {
          "family": 8,
          "condition": "shift",
          "truth": [
            -2.3,
            1.15
          ],
          "sites": 12,
          "map": [
            -3,
            2
          ],
          "mean": [
            -2.077782399935979,
            1.1121522890469806
          ],
          "mapError": 1.1011357772772623,
          "meanError": 0.22541763684901941,
          "nominalError": 2.571478174124758,
          "topProbability": 0.054767092853138195
        },
        {
          "family": 9,
          "condition": "combined",
          "truth": [
            1.8,
            -2.4
          ],
          "sites": 12,
          "map": [
            2.5,
            -1.5
          ],
          "mean": [
            1.5586684603872938,
            -1.8524628329695259
          ],
          "mapError": 1.1401754250991378,
          "meanError": 0.5983626503146703,
          "nominalError": 3,
          "topProbability": 0.03609698959824938
        },
        {
          "family": 10,
          "condition": "lowContrast",
          "truth": [
            -0.35,
            2.25
          ],
          "sites": 12,
          "map": [
            -1,
            3
          ],
          "mean": [
            -0.267889738665984,
            1.465040244691667
          ],
          "mapError": 0.9924716620639604,
          "meanError": 0.7892426195220695,
          "nominalError": 2.27705950734714,
          "topProbability": 0.020652362044816217
        },
        {
          "family": 11,
          "condition": "shadow",
          "truth": [
            2.65,
            0.85
          ],
          "sites": 12,
          "map": [
            1.5,
            0.5
          ],
          "mean": [
            2.148266115715919,
            0.8548915917563144
          ],
          "mapError": 1.2020815280171306,
          "meanError": 0.5017577286985243,
          "nominalError": 2.782984010015149,
          "topProbability": 0.05592690719450812
        }
      ]
    },
    "print": {
      "w": [
        1.7641237754534689,
        1.4309418237961744,
        2.0771255760811353
      ],
      "sd": [
        0.31965727882502565,
        0.3478192657602155,
        0.31070071697497786
      ],
      "meanMapError": 0.2656741558682941,
      "meanPosteriorError": 0.10330025678498966,
      "withinHalfPixel": 4,
      "rows": [
        {
          "family": 8,
          "condition": "shift",
          "truth": [
            -2.3,
            1.15
          ],
          "sites": 12,
          "map": [
            -2,
            1
          ],
          "mean": [
            -2.2040774794548867,
            1.0954530091826538
          ],
          "mapError": 0.3354101966249683,
          "meanError": 0.11034719821977941,
          "nominalError": 2.571478174124758,
          "topProbability": 0.2200512340129808
        },
        {
          "family": 9,
          "condition": "combined",
          "truth": [
            1.8,
            -2.4
          ],
          "sites": 12,
          "map": [
            2,
            -2.5
          ],
          "mean": [
            1.8110293183147341,
            -2.353501100831202
          ],
          "mapError": 0.22360679774997896,
          "meanError": 0.047789051951234104,
          "nominalError": 3,
          "topProbability": 0.17409226302873895
        },
        {
          "family": 10,
          "condition": "lowContrast",
          "truth": [
            -0.35,
            2.25
          ],
          "sites": 12,
          "map": [
            -0.5,
            2
          ],
          "mean": [
            -0.33786913294691523,
            2.1862161936694755
          ],
          "mapError": 0.29154759474226505,
          "meanError": 0.06492712750052533,
          "nominalError": 2.27705950734714,
          "topProbability": 0.17724212719962812
        },
        {
          "family": 11,
          "condition": "shadow",
          "truth": [
            2.65,
            0.85
          ],
          "sites": 12,
          "map": [
            2.5,
            1
          ],
          "mean": [
            2.4670332171832565,
            0.9017250628908882
          ],
          "mapError": 0.2121320343559642,
          "meanError": 0.1901376494684198,
          "nominalError": 2.782984010015149,
          "topProbability": 0.23196690038800682
        }
      ]
    },
    "joint": {
      "w": [
        0.4085111151589345,
        0.40750979847404795,
        1.721685275743222,
        1.4025369617301313,
        2.0107811435588214
      ],
      "sd": [
        0.14421625491868656,
        0.1395271858289845,
        0.31965727882502565,
        0.3478192657602155,
        0.31070071697497786
      ],
      "meanMapError": 0.2656741558682941,
      "meanPosteriorError": 0.10235983122301662,
      "withinHalfPixel": 4,
      "rows": [
        {
          "family": 8,
          "condition": "shift",
          "truth": [
            -2.3,
            1.15
          ],
          "sites": 12,
          "map": [
            -2,
            1
          ],
          "mean": [
            -2.209842369744362,
            1.0927265417167464
          ],
          "mapError": 0.3354101966249683,
          "meanError": 0.10681126961625304,
          "nominalError": 2.571478174124758,
          "topProbability": 0.22815251588958652
        },
        {
          "family": 9,
          "condition": "combined",
          "truth": [
            1.8,
            -2.4
          ],
          "sites": 12,
          "map": [
            2,
            -2.5
          ],
          "mean": [
            1.8122782944559157,
            -2.354921165983822
          ],
          "mapError": 0.22360679774997896,
          "meanError": 0.04672106367586576,
          "nominalError": 3,
          "topProbability": 0.17408694990541276
        },
        {
          "family": 10,
          "condition": "lowContrast",
          "truth": [
            -0.35,
            2.25
          ],
          "sites": 12,
          "map": [
            -0.5,
            2
          ],
          "mean": [
            -0.3382711477526435,
            2.186161200609438
          ],
          "mapError": 0.29154759474226505,
          "meanError": 0.06490730531048652,
          "nominalError": 2.27705950734714,
          "topProbability": 0.17449597486345708
        },
        {
          "family": 11,
          "condition": "shadow",
          "truth": [
            2.65,
            0.85
          ],
          "sites": 12,
          "map": [
            2.5,
            1
          ],
          "mean": [
            2.465292535278929,
            0.8986213187705446
          ],
          "mapError": 0.2121320343559642,
          "meanError": 0.19099968628946118,
          "nominalError": 2.782984010015149,
          "topProbability": 0.24059166327668485
        }
      ]
    }
  }
}
```
