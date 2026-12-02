# RRE-5 first probabilistic response-factor experiment

Enumerate blank, every single-mark choice and each two-mark hypothesis. Use a latent positive added-ink intensity mixture and a robust null distribution estimated from the lower signed residuals across the sheet. Model probabilities are conditional on simplifying assumptions, not calibrated real-world confidence. No CNN training. Separate causal stress generator varies pencil opacity, partial fill, double marks, erasure residuals, smooth curl, blur, shadow and noise. A deliberately erased mark can be blank or reviewed, never confidently read as a mark. The signed classifier lacks exact multiple-mark identities, so those are counted as review rather than exact. Results:
[
  {
    "seed": 1111,
    "level": 0.5,
    "signed": {
      "total": 30,
      "correct": 24,
      "wrong": 4,
      "review": 2,
      "correctSingle": 18,
      "correctBlank": 3,
      "correctMultiple": 0,
      "erasuresSafe": 3
    },
    "bayes": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "oracle": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "nullFit": {
      "center": -0.021951070661969007,
      "sigma": 0.026
    }
  },
  {
    "seed": 2222,
    "level": 1,
    "signed": {
      "total": 30,
      "correct": 25,
      "wrong": 2,
      "review": 3,
      "correctSingle": 19,
      "correctBlank": 3,
      "correctMultiple": 0,
      "erasuresSafe": 3
    },
    "bayes": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "oracle": {
      "total": 30,
      "correct": 22,
      "wrong": 0,
      "review": 8,
      "correctSingle": 19,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "nullFit": {
      "center": -0.03236549276109477,
      "sigma": 0.026
    }
  },
  {
    "seed": 3333,
    "level": 1.5,
    "signed": {
      "total": 30,
      "correct": 22,
      "wrong": 2,
      "review": 6,
      "correctSingle": 16,
      "correctBlank": 3,
      "correctMultiple": 0,
      "erasuresSafe": 3
    },
    "bayes": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "oracle": {
      "total": 30,
      "correct": 21,
      "wrong": 0,
      "review": 9,
      "correctSingle": 18,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "nullFit": {
      "center": -0.03579207768155693,
      "sigma": 0.026
    }
  },
  {
    "seed": 4444,
    "level": 2,
    "signed": {
      "total": 30,
      "correct": 23,
      "wrong": 5,
      "review": 2,
      "correctSingle": 17,
      "correctBlank": 3,
      "correctMultiple": 0,
      "erasuresSafe": 3
    },
    "bayes": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "oracle": {
      "total": 30,
      "correct": 20,
      "wrong": 0,
      "review": 10,
      "correctSingle": 17,
      "correctBlank": 0,
      "correctMultiple": 3,
      "erasuresSafe": 3
    },
    "nullFit": {
      "center": -0.04212731904967998,
      "sigma": 0.026
    }
  }
]

Do not infer production readiness. Need calibrate noise model, compare priors, include alternatives beyond two marks and jointly optimize local geometry/illumination and mark state; identity alternative scoring and actual pretrained feature fusion remain open.
