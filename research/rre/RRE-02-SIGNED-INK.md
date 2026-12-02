# RRE signed optical-density experiment

Initial subtraction falsely interpreted a blank NR position as marked even under approximate oracle alignment. Its per-bubble black calibration was unstable because blur and filled ink alter the apparent ring black level; positive-only difference also cannot cancel misalignment-induced paired positive/negative residuals. V2 instead normalizes each reference/observation patch by robust local white level, integrates signed added optical darkness over the core and perimeter, and estimates a locally affine smooth displacement from multiple persistent feature matches. Outer contour evidence refines a shared group displacement with a soft regularizer. Exact synthetic oracle iteratively inverts the known displacement field at each bubble rather than using group-center approximation.

Exploratory results (first three cases development, latter three additional seeds; not independently blinded):
[
  {
    "seed": 832,
    "level": 0.5,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  },
  {
    "seed": 837,
    "level": 1,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  },
  {
    "seed": 842,
    "level": 1.5,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  },
  {
    "seed": 991,
    "level": 0.8,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  },
  {
    "seed": 1417,
    "level": 1.2,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  },
  {
    "seed": 8321,
    "level": 1.5,
    "signed": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "mix2": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    },
    "raw2": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0
    },
    "oracle": {
      "total": 30,
      "correct": 30,
      "wrong": 0,
      "review": 0,
      "blank": 1
    }
  }
]

The new scoring model remains heuristic; classification thresholds not calibrated, blank and multiple states need a broader stress corpus. Wrong-layout rejection is not yet implemented. Neither candidate is deployable. Further evaluate on existing separate photographic fixtures.
