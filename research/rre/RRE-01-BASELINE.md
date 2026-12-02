# RRE-1–RRE-5 first experimental baseline

**Research only.** Product DTR-R5 remains unchanged. No user-supplied document, answer values, profile or image is included. Simulated sheets use random marks generated from a deterministic seed.

## Causal model
Reference print → added ink → smoothly varying geometric displacement → optical blur, spatial illumination and noise. Current prototype operates in approximately rectified coordinates, not arbitrary raw camera poses. It models smooth distortion but not full 3D folds, clipping or printer variation. Synthetic glyphs are deliberately simple and are not sufficient to establish real-world accuracy.

## Comparison
Seed-only absolute darkness; registered absolute darkness; normalized intensity-patch correspondence; oriented-gradient correspondence; hybrid patch/gradient correspondence plus outer-contour group refinement; differential ink with engineered feature fusion. Oracle approximate alignment separates mark inference from correspondence. Feature matches outside response regions use a distinctiveness margin; spatially weighted robust displacement estimation provides a continuous prior. Filled interiors do not participate in the initial correspondence. Outer gradient evidence refines each response group, with a soft displacement penalty. Local white/black normalization and added-ink measurement against reference replace fixed core darkness alone. Competing choices are evaluated together. Blank/multiple/uncertain states remain explicit. This is alternating optimization and heuristic fusion, not calibrated Bayesian posterior inference or formal EM.

## First executed results
[
  {
    "level": 0.5,
    "seed": {
      "total": 30,
      "correct": 15,
      "wrong": 0,
      "review": 15,
      "blank": 0,
      "matches": 0
    },
    "raw": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0,
      "matches": 102
    },
    "patch": {
      "total": 30,
      "correct": 29,
      "wrong": 1,
      "review": 0,
      "blank": 0,
      "matches": 110
    },
    "edge": {
      "total": 30,
      "correct": 29,
      "wrong": 1,
      "review": 0,
      "blank": 0,
      "matches": 93
    },
    "hybrid": {
      "total": 30,
      "correct": 29,
      "wrong": 1,
      "review": 0,
      "blank": 0,
      "matches": 102
    },
    "fusion": {
      "total": 30,
      "correct": 29,
      "wrong": 0,
      "review": 1,
      "blank": 0,
      "matches": 102
    },
    "oracle": {
      "total": 30,
      "correct": 29,
      "wrong": 1,
      "review": 0,
      "blank": 0
    }
  },
  {
    "level": 1,
    "seed": {
      "total": 30,
      "correct": 8,
      "wrong": 0,
      "review": 22,
      "blank": 0,
      "matches": 0
    },
    "raw": {
      "total": 30,
      "correct": 27,
      "wrong": 0,
      "review": 3,
      "blank": 0,
      "matches": 96
    },
    "patch": {
      "total": 30,
      "correct": 18,
      "wrong": 1,
      "review": 11,
      "blank": 0,
      "matches": 99
    },
    "edge": {
      "total": 30,
      "correct": 24,
      "wrong": 0,
      "review": 6,
      "blank": 0,
      "matches": 105
    },
    "hybrid": {
      "total": 30,
      "correct": 25,
      "wrong": 1,
      "review": 4,
      "blank": 0,
      "matches": 96
    },
    "fusion": {
      "total": 30,
      "correct": 26,
      "wrong": 0,
      "review": 4,
      "blank": 0,
      "matches": 96
    },
    "oracle": {
      "total": 30,
      "correct": 29,
      "wrong": 1,
      "review": 0,
      "blank": 0
    }
  },
  {
    "level": 1.5,
    "seed": {
      "total": 30,
      "correct": 1,
      "wrong": 5,
      "review": 24,
      "blank": 6,
      "matches": 0
    },
    "raw": {
      "total": 30,
      "correct": 17,
      "wrong": 0,
      "review": 13,
      "blank": 0,
      "matches": 98
    },
    "patch": {
      "total": 30,
      "correct": 10,
      "wrong": 0,
      "review": 20,
      "blank": 0,
      "matches": 105
    },
    "edge": {
      "total": 30,
      "correct": 11,
      "wrong": 0,
      "review": 19,
      "blank": 0,
      "matches": 101
    },
    "hybrid": {
      "total": 30,
      "correct": 16,
      "wrong": 0,
      "review": 14,
      "blank": 0,
      "matches": 98
    },
    "fusion": {
      "total": 30,
      "correct": 17,
      "wrong": 0,
      "review": 13,
      "blank": 0,
      "matches": 98
    },
    "oracle": {
      "total": 30,
      "correct": 16,
      "wrong": 1,
      "review": 13,
      "blank": 0
    }
  }
]

## Limitations and next experiments
Only three procedural cases; no held-out independent photographic corpus yet. Wrong-layout fixture generator exists but explicit document identity hypotheses and reject calibration are not implemented. No student-grading authorization. No claim of safety or product readiness. Need cross-engine evaluation on existing independent photographic fixtures, held-out perturbations, partial/erased/multiple marks, identity alternatives, dense correspondence, actual OCR/pretrained CNN comparisons, runtime profiling and local replay. Do not commit confidential inputs or derived answers.
