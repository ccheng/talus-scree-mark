# RRE-22b — Pixel-domain pose and response coupling

Research only. Independent synthetic bubble-row renderer with 4 or 10 choices, printed NR strokes, fractional 2D translation, ring contrast, illumination changes, Gaussian pixel noise, weak marks and erasure ghosts. Forty-eight rows per scenario. The contour channel proposes translations on a .75 px grid; an outer ring contrast score determines a heuristic pose distribution. Core residuals use local independent white bands for brightness calibration. Compare same generalized exact-set likelihood using self-estimated background (lowest n-2 scores) vs independently observed local background, and best-pose vs conditional-pose mixture/consensus. The same nominal .985 posterior decision threshold and observability floor apply to all. Mark/ghost distributions are inherited exploratory mixtures; ring weights are not calibrated likelihoods. The pose posterior is a modular heuristic mixture, not a fully joint generative image model. In particular no claim that pose-specific sampled core likelihoods can be multiplied into independent geometric evidence. The intended identity is assumed known for this controlled row experiment. Independent document qualification, camera capture and full engine integration remain outstanding. Run: node --input-type=module -e "import {experiment} from './research/rre/pose-response-inference.mjs'; console.log(JSON.stringify(experiment(),null,2))".

```json
{
  "ordinary": {
    "meanPoseError": 0.287,
    "meanPlausible": 1.646,
    "self": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "anchored": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "poseMarginal": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "poseGuard": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    }
  },
  "blank": {
    "meanPoseError": 0.286,
    "meanPlausible": 1.625,
    "self": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "anchored": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseMarginal": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseGuard": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    }
  },
  "weak": {
    "meanPoseError": 0.287,
    "meanPlausible": 1.625,
    "self": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "anchored": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseMarginal": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseGuard": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    }
  },
  "ghost": {
    "meanPoseError": 0.287,
    "meanPlausible": 1.625,
    "self": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "anchored": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseMarginal": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseGuard": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    }
  },
  "offset": {
    "meanPoseError": 0.287,
    "meanPlausible": 1.646,
    "self": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "anchored": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "poseMarginal": {
      "correct": 47,
      "wrong": 0,
      "review": 1
    },
    "poseGuard": {
      "correct": 47,
      "wrong": 0,
      "review": 1
    }
  },
  "triple": {
    "meanPoseError": 0.286,
    "meanPlausible": 1.708,
    "self": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "anchored": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseMarginal": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "poseGuard": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    }
  },
  "dense": {
    "meanPoseError": 0.286,
    "meanPlausible": 1.75,
    "self": {
      "correct": 0,
      "wrong": 0,
      "review": 48
    },
    "anchored": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "poseMarginal": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "poseGuard": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    }
  },
  "low-contrast": {
    "meanPoseError": 0.297,
    "meanPlausible": 3.604,
    "self": {
      "correct": 48,
      "wrong": 0,
      "review": 0
    },
    "anchored": {
      "correct": 43,
      "wrong": 0,
      "review": 5
    },
    "poseMarginal": {
      "correct": 43,
      "wrong": 0,
      "review": 5
    },
    "poseGuard": {
      "correct": 43,
      "wrong": 0,
      "review": 5
    }
  }
}
```
