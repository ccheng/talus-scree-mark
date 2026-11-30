# RRE-19b — Frozen handwriting CNN and symbol gate

Research-only qualification of existing adapted CNN weights and existing symbol gate, not new CNN training or independent handwriting evaluation. Vector-stroke digits, dots, blanks, crosses, isolated strokes, fragments, scribbles, multiple digits and erasure traces, with 16 seeds per category per ordinary/shifted condition; contrast, pose, stroke width, noise and slant variation. Correctness uses the existing native confident-symbol threshold; negatives require withholding, not merely selecting a non-digit. Ungated digit top-1 shown separately (no negative-rejection capability). The source bodies for eight native functions were checked for equivalence ignoring whitespace, then executed with actual frozen asset bytes. The committed harness imports the actual native modules. Renderer-generated strokes are not human handwriting or independent MNIST. Existing handwriting is advisory only; no production changes or automatic bubble filling. Run node research/rre/benchmark-frozen-handwriting.mjs.

```json
{
  "ordinary": {
    "digit": {
      "correct": 115,
      "wrong": 0,
      "review": 45
    },
    "dot": {
      "correct": 16,
      "wrong": 0,
      "review": 0
    },
    "negative": {
      "accepted": 11,
      "rejected": 101
    },
    "negativeByType": {
      "blank": {
        "accepted": 0,
        "rejected": 16
      },
      "cross": {
        "accepted": 3,
        "rejected": 13
      },
      "stroke": {
        "accepted": 0,
        "rejected": 16
      },
      "fragment": {
        "accepted": 0,
        "rejected": 16
      },
      "scribble": {
        "accepted": 3,
        "rejected": 13
      },
      "two-digits": {
        "accepted": 0,
        "rejected": 16
      },
      "erased": {
        "accepted": 5,
        "rejected": 11
      }
    },
    "ungatedDigitTop1": {
      "correct": 159,
      "wrong": 1
    },
    "confidentNegativeExamples": [
      {
        "kind": "cross",
        "seed": 116323,
        "symbol": "4",
        "confidence": 0.8659
      },
      {
        "kind": "cross",
        "seed": 119894,
        "symbol": "1",
        "confidence": 0.9085
      },
      {
        "kind": "cross",
        "seed": 152033,
        "symbol": "1",
        "confidence": 0.9339
      },
      {
        "kind": "scribble",
        "seed": 136509,
        "symbol": "2",
        "confidence": 0.882
      },
      {
        "kind": "scribble",
        "seed": 140080,
        "symbol": "4",
        "confidence": 0.8557
      },
      {
        "kind": "scribble",
        "seed": 175790,
        "symbol": "2",
        "confidence": 0.9607
      },
      {
        "kind": "erased",
        "seed": 148776,
        "symbol": "8",
        "confidence": 0.9736
      },
      {
        "kind": "erased",
        "seed": 155918,
        "symbol": "6",
        "confidence": 0.8984
      }
    ]
  },
  "shift": {
    "digit": {
      "correct": 19,
      "wrong": 0,
      "review": 141
    },
    "dot": {
      "correct": 2,
      "wrong": 0,
      "review": 14
    },
    "negative": {
      "accepted": 0,
      "rejected": 112
    },
    "negativeByType": {
      "blank": {
        "accepted": 0,
        "rejected": 16
      },
      "cross": {
        "accepted": 0,
        "rejected": 16
      },
      "stroke": {
        "accepted": 0,
        "rejected": 16
      },
      "fragment": {
        "accepted": 0,
        "rejected": 16
      },
      "scribble": {
        "accepted": 0,
        "rejected": 16
      },
      "two-digits": {
        "accepted": 0,
        "rejected": 16
      },
      "erased": {
        "accepted": 0,
        "rejected": 16
      }
    },
    "ungatedDigitTop1": {
      "correct": 146,
      "wrong": 14
    },
    "confidentNegativeExamples": []
  }
}
```
