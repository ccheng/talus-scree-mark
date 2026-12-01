# RRE-22c.1 / RRE-23 — Bounded full-sheet correction

V1 exposed printed-digit mask bias and insufficient localized identity rejection. V2 retains the V1 independent background observations, but measures signed ink over a full disk extending past the ring to conserve printed ink under blur. This is a simplified differential measurement, not a calibrated likelihood for all lighting and print conditions. Tightens held-content agreement and tests displaced row alternatives; any contradiction or too many unobservable rows withholds the sheet. No tuning on the second seed set after execution. Same renderer and two layout families, so new seeds are not independently blinded or a genuinely new family. Original thresholds remain experimental. Multiple marks are literal observed sets; not an authorized grading policy. Both sets evaluated against unchanged RRE-V4. The complete actual engine and posterior source were fetched and executed in JS; Node reproduction pending.

Characterization (same seeds as V1):
```json
{
  "ordinary": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 17,
    "wrong": 0,
    "review": 31,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
    }
  },
  "warp": {
    "valid": 4,
    "identityAccepted": 1,
    "falseAccepted": 0,
    "correct": 7,
    "wrong": 0,
    "review": 41,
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
    "correct": 6,
    "wrong": 0,
    "review": 42,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {},
    "identityReasons": {
      "inconsistent-printed-bubble-geometry": 2,
      "candidate": 2
    }
  },
  "weak": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 13,
    "wrong": 2,
    "review": 33,
    "baselineCorrect": 24,
    "baselineWrong": 6,
    "baselineReview": 18,
    "wrongReasons": {
      "clean-background-control": 2
    },
    "identityReasons": {
      "candidate": 4
    }
  },
  "erasure": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 12,
    "wrong": 0,
    "review": 36,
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
    "correct": 13,
    "wrong": 0,
    "review": 35,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
    }
  },
  "different-text": {
    "valid": 0,
    "identityAccepted": 0,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 32,
    "baselineWrong": 5,
    "baselineReview": 11,
    "wrongReasons": {},
    "identityReasons": {
      "printed-content-mismatch-or-insufficient-evidence": 4
    }
  },
  "row-shift": {
    "valid": 0,
    "identityAccepted": 3,
    "falseAccepted": 3,
    "correct": 14,
    "wrong": 0,
    "review": 34,
    "baselineCorrect": 28,
    "baselineWrong": 5,
    "baselineReview": 15,
    "wrongReasons": {},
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

Fresh seed characterization:
```json
{
  "ordinary": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 17,
    "wrong": 0,
    "review": 31,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
    }
  },
  "warp": {
    "valid": 4,
    "identityAccepted": 0,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "inconsistent-printed-bubble-geometry": 4
    }
  },
  "shadow": {
    "valid": 4,
    "identityAccepted": 0,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "inconsistent-printed-bubble-geometry": 4
    }
  },
  "weak": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 10,
    "wrong": 1,
    "review": 37,
    "baselineCorrect": 24,
    "baselineWrong": 7,
    "baselineReview": 17,
    "wrongReasons": {
      "clean-background-control": 1
    },
    "identityReasons": {
      "candidate": 4
    }
  },
  "erasure": {
    "valid": 4,
    "identityAccepted": 3,
    "falseAccepted": 0,
    "correct": 6,
    "wrong": 0,
    "review": 42,
    "baselineCorrect": 32,
    "baselineWrong": 7,
    "baselineReview": 9,
    "wrongReasons": {},
    "identityReasons": {
      "inconsistent-printed-bubble-geometry": 1,
      "candidate": 3
    }
  },
  "noisy": {
    "valid": 4,
    "identityAccepted": 4,
    "falseAccepted": 0,
    "correct": 13,
    "wrong": 0,
    "review": 35,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
    }
  },
  "different-text": {
    "valid": 0,
    "identityAccepted": 0,
    "falseAccepted": 0,
    "correct": 0,
    "wrong": 0,
    "review": 48,
    "baselineCorrect": 32,
    "baselineWrong": 6,
    "baselineReview": 10,
    "wrongReasons": {},
    "identityReasons": {
      "printed-content-mismatch-or-insufficient-evidence": 4
    }
  },
  "row-shift": {
    "valid": 0,
    "identityAccepted": 4,
    "falseAccepted": 4,
    "correct": 17,
    "wrong": 0,
    "review": 31,
    "baselineCorrect": 28,
    "baselineWrong": 6,
    "baselineReview": 14,
    "wrongReasons": {},
    "identityReasons": {
      "candidate": 4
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
