# RRE-22c / RRE-23 — Full-sheet research integration

Research only. Input is a rectified blank and completed image plus enrolled bubble geometry; no answer key used by inference. Printed-content patch correspondences exclude reference bubble regions; fit and held-out patch centers are distinct but adjacent patches can be correlated. Bounded local alignment and held content correlation gate precede ring and response inference. This is a heuristic candidate identity gate, not validated document identity or blank enrollment authenticity. Uses the RRE-22b exact set posterior and experimental clean-background blank decision (not calibrated). All thresholds exploratory. Full-sheet renderer uses hand-authored bitmap glyphs, 12 response groups, 2 geometry families, 4 seeds per condition, procedural shadows, blur, noise, local warp, weak/erasure controls and same-geometry text/row contradictions. Crop classified as unusable capture, not different document. Ground truth of invalid documents used only to diagnose downstream behavior, not meaningful grading accuracy. Compare original V4 without identity gate. Run `node --input-type=module -e "import * as e from './research/rre/engine.mjs'; import {setDistribution} from './research/rre/pose-response-inference.mjs'; import {evaluateUnified} from './research/rre/unified-sheet.mjs'; console.log(JSON.stringify(evaluateUnified({...e,setDistribution}),null,2))"`. Executed actual retrieved source in JS with module export wrappers removed. New synthetic corpus is not independently blinded and not physical photographs.

```json
{
  "ordinary": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 4,
    "wrong": 3,
    "review": 41,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {
      "exact-set": 3
    },
    "identityReasons": {
      "candidate": 4
    }
  },
  "warp": {
    "valid": 4,
    "identityAccepted": 1,
    "falseAccepted": 0,
    "correct": 2,
    "wrong": 0,
    "review": 46,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 1,
      "inconsistent-printed-bubble-geometry": 3
    }
  },
  "shadow": {
    "valid": 4,
    "identityAccepted": 2,
    "falseAccepted": 0,
    "correct": 2,
    "wrong": 4,
    "review": 42,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {
      "exact-set": 4
    },
    "identityReasons": {
      "inconsistent-printed-bubble-geometry": 2,
      "candidate": 2
    }
  },
  "weak": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 4,
    "wrong": 5,
    "review": 39,
    "baselineCorrect": 24,
    "baselineWrong": 6,
    "baselineReview": 18,
    "wrongReasons": {
      "exact-set": 5
    },
    "identityReasons": {
      "candidate": 4
    }
  },
  "erasure": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
    }
  },
  "noisy": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 2,
    "wrong": 4,
    "review": 42,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {
      "exact-set": 4
    },
    "identityReasons": {
      "candidate": 4
    }
  },
  "different-text": {
    "valid": 0,
    "identityAccepted": 2,
    "falseAccepted": 2,
    "correct": 2,
    "wrong": 3,
    "review": 43,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {
      "exact-set": 3
    },
    "identityReasons": {
      "candidate": 2,
      "inconsistent-printed-bubble-geometry": 2
    }
  },
  "row-shift": {
    "valid": 0,
    "identityAccepted": 3,
    "falseAccepted": 3,
    "correct": 4,
    "wrong": 3,
    "review": 41,
    "baselineCorrect": 28,
    "baselineWrong": 5,
    "baselineReview": 15,
    "wrongReasons": {
      "exact-set": 3
    },
    "identityReasons": {
      "candidate": 3,
      "inconsistent-printed-bubble-geometry": 1
    }
  },
  "crop": {
    "valid": 0,
    "identityAccepted": 0,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 20,
    "baselineWrong": 5,
    "baselineReview": 23,
    "wrongReasons": {},
    "identityReasons": {
      "printed-content-mismatch-or-insufficient-evidence": 4
    }
  }
}
```
