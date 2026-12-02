# RRE-15–17 — Batch A probabilistic foundations

Research only. Exact marked-set hypotheses for 2–12 choices; a cardinality prior distributes mass uniformly across sets of each size and has a geometric tail for multiple marks. Offset is marginalized on seven nodes. Explicit weak/ghost overlap is modeled with a mixture in the unmarked likelihood (not a validated erasure classifier); deliberate marks also include weak components. Adaptation is a single leave-one-response-out shrinkage update of class responsibilities, not full EM; guarded version requires fixed and adapted models agree and both exceed the decision threshold. All use exact-set posterior threshold .985. Restricted comparator uses the same framework restricted to <=2 marks (not original V4). Six deterministic sheets of 60 responses per scenario. Reuses first six RRE-14 seeds for characterization, not independent validation; dense scenario adds all-choice marks. Model family and parameters exploratory. No production use. Run: node --input-type=module -e "import {stressA} from './research/rre/response-hypotheses.mjs'; console.log(JSON.stringify(stressA(),null,2))".

```json
{
  "ordinary": {
    "restricted": {
      "correct": 269,
      "wrong": 0,
      "review": 91,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "general": {
      "correct": 273,
      "wrong": 0,
      "review": 87,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 182,
      "wrong": 0,
      "review": 178,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 213,
      "wrong": 0,
      "review": 147,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 182,
      "wrong": 0,
      "review": 178,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "blank-heavy": {
    "restricted": {
      "correct": 48,
      "wrong": 0,
      "review": 312,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "general": {
      "correct": 51,
      "wrong": 0,
      "review": 309,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 36,
      "wrong": 0,
      "review": 324,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 77,
      "wrong": 0,
      "review": 283,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 29,
      "wrong": 0,
      "review": 331,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "all-blank": {
    "restricted": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "general": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 150,
      "wrong": 0,
      "review": 210,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "weak": {
    "restricted": {
      "correct": 36,
      "wrong": 1,
      "review": 323,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 1
    },
    "general": {
      "correct": 41,
      "wrong": 1,
      "review": 318,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 1
    },
    "ambiguous": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "erasures": {
    "restricted": {
      "correct": 198,
      "wrong": 10,
      "review": 152,
      "falseBlank": 0,
      "falseMark": 10,
      "wrongSet": 0
    },
    "general": {
      "correct": 215,
      "wrong": 16,
      "review": 129,
      "falseBlank": 0,
      "falseMark": 16,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 152,
      "wrong": 0,
      "review": 208,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 172,
      "wrong": 0,
      "review": 188,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 152,
      "wrong": 0,
      "review": 208,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "offset": {
    "restricted": {
      "correct": 4,
      "wrong": 0,
      "review": 356,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "general": {
      "correct": 3,
      "wrong": 0,
      "review": 357,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 1,
      "wrong": 0,
      "review": 359,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 2,
      "wrong": 0,
      "review": 358,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 1,
      "wrong": 0,
      "review": 359,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "triple": {
    "restricted": {
      "correct": 246,
      "wrong": 24,
      "review": 90,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 24
    },
    "general": {
      "correct": 240,
      "wrong": 0,
      "review": 120,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 161,
      "wrong": 0,
      "review": 199,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 135,
      "wrong": 0,
      "review": 225,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 135,
      "wrong": 0,
      "review": 225,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  },
  "dense": {
    "restricted": {
      "correct": 1,
      "wrong": 0,
      "review": 359,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "general": {
      "correct": 4,
      "wrong": 0,
      "review": 356,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "ambiguous": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "adapt": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    },
    "guard": {
      "correct": 0,
      "wrong": 0,
      "review": 360,
      "falseBlank": 0,
      "falseMark": 0,
      "wrongSet": 0
    }
  }
}
```
