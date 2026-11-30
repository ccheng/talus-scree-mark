# RRE-21–22 — Batch C explicit document hypotheses and geometric coupling

Research-only feature-domain prototype, not an image detector. Three blocks, 24 non-answer landmarks, 48 bubble contours, 12 four-choice responses. Synthetic coordinates and two-dimensional abstract descriptor observations, missing features, translations, block warp and noise. Candidate matching uses greedy one-to-one matching, median global displacement and bounded local block corrections, then spatially separate fit/holdout landmarks, contour consistency, localized row residual and candidate ambiguity. Known alternative and unknown layouts include changes to semantic descriptors, row shifts, or identical observed layout. Competing candidate scores are heuristic residual costs, not calibrated likelihoods. Thresholds fixed before executing benchmark. Unknown outcome includes insufficient observations or indistinguishable alternatives; cannot disambiguate genuinely identical visual evidence unless external identity is supplied. Three configurations: geometry-only with block correction, joint descriptor evidence with global-only geometry, joint descriptor evidence with block correction. Forty sheets per case. The simple attenuated ink sampler demonstrates downstream geometry coupling; not Batch A/B classifier or joint image-level probabilistic inference. No independent photographic qualification. Run node --input-type=module -e "import {experimentC} from './research/rre/document-hypotheses.mjs'; console.log(JSON.stringify(experimentC(),null,2))".

```json
{
  "ordinary": {
    "geometry": {
      "accept": 39,
      "other": 0,
      "unknown": 1,
      "correctResponses": 468,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.432,
      "geometries": 39
    },
    "global": {
      "accept": 35,
      "other": 0,
      "unknown": 5,
      "correctResponses": 420,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.931,
      "geometries": 35
    },
    "joint": {
      "accept": 35,
      "other": 0,
      "unknown": 5,
      "correctResponses": 420,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.426,
      "geometries": 35
    }
  },
  "warp": {
    "geometry": {
      "accept": 39,
      "other": 0,
      "unknown": 1,
      "correctResponses": 468,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.607,
      "geometries": 39
    },
    "global": {
      "accept": 7,
      "other": 0,
      "unknown": 33,
      "correctResponses": 83,
      "wrongResponses": 0,
      "reviewResponses": 1,
      "meanGeometryError": 1.548,
      "geometries": 7
    },
    "joint": {
      "accept": 35,
      "other": 0,
      "unknown": 5,
      "correctResponses": 420,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.608,
      "geometries": 35
    }
  },
  "noisy": {
    "geometry": {
      "accept": 1,
      "other": 0,
      "unknown": 39,
      "correctResponses": 12,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.55,
      "geometries": 1
    },
    "global": {
      "accept": 1,
      "other": 0,
      "unknown": 39,
      "correctResponses": 12,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.8,
      "geometries": 1
    },
    "joint": {
      "accept": 1,
      "other": 0,
      "unknown": 39,
      "correctResponses": 12,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": 0.994,
      "geometries": 1
    }
  },
  "partial": {
    "geometry": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  },
  "known-alternative": {
    "geometry": {
      "accept": 0,
      "other": 39,
      "unknown": 1,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 35,
      "unknown": 5,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 35,
      "unknown": 5,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  },
  "unknown-layout": {
    "geometry": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  },
  "same-geometry-different-text": {
    "geometry": {
      "accept": 39,
      "other": 0,
      "unknown": 1,
      "correctResponses": 468,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  },
  "unknown-row-shift": {
    "geometry": {
      "accept": 0,
      "other": 39,
      "unknown": 1,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  },
  "identical-registered-alternative": {
    "geometry": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "global": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    },
    "joint": {
      "accept": 0,
      "other": 0,
      "unknown": 40,
      "correctResponses": 0,
      "wrongResponses": 0,
      "reviewResponses": 0,
      "meanGeometryError": null,
      "geometries": 0
    }
  }
}
```
