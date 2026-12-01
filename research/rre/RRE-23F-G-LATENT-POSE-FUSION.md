# RRE-23f/g — First latent document/pose factor model

Actual SRE geometry and printed landmark adapters plus existing RRE native pyramid and visual word matching. Three candidate providers (nominal paper pose, native pyramid, word shape); four development and four test sheets from different geometry families of the existing bitmap renderer, paired ordinary, warp, changed header text, shifted MC row. RRE renderer's horizontal digit groups are not complete Alberta NR; only its six enrolled MC rows participate in the structural geometry checks. Landmarks selected from reference-only header bands, using actual SRE patch encoding and NCC; not full production landmark enrollment. Evaluate existing geometry on all available candidates even if earlier statistical gate fails. RRE native matching still uses original internal candidate filters. Native pyramid is not literal SIFT. Actual pinned SRE and research source executed in isolated JS; synthetic intermediate feature vectors committed separately. The larger benchmark timed out and was not used. Extremely small exploratory demonstration, not a trained production model or independent qualification. Document validity combines identity and usability in this prototype; must separate in future. No grading.

Model: unknown hypothesis score zero; known-document pose hypotheses share a conditional uniform prior. Marginalize latent pose when training with sheet-level labels; regularized gradient descent; train-only scaling. Change feature-group configuration to rewire model. Gradient check verifies derivative against central finite difference on two-pose control. No calibration data or deployment confidence threshold. Different candidate generators can agree on wrong document; correlated features not treated as independent probabilities. Pose support does not establish document identity. No actual pose-error truth or full SRE baseline tested.

All three provider candidates were available on all eight controls. For both warped sheets, nominal corner seed geometry failed; native pyramid and visual word candidates both passed unchanged SRE MC geometry. Both changed-header sheets passed MC geometry at all three poses, and both shifted-row sheets failed at all three poses. These are geometry checks, not overall SRE decisions.

```json
{
  "result": {
    "training": 4,
    "testing": 4,
    "models": {
      "geometry": {
        "nll": 2.9099,
        "cutoffs": {
          "0.5": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          },
          "0.8": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          },
          "0.95": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          }
        },
        "conditions": {
          "ordinary": [
            0.0004
          ],
          "warp": [
            0.0434
          ],
          "different-text": [
            0.0117
          ],
          "row-shift": [
            0.4775
          ]
        }
      },
      "correspondence": {
        "nll": 0.4734,
        "cutoffs": {
          "0.5": {
            "validAccepted": 2,
            "invalidAccepted": 1,
            "validWithheld": 0,
            "invalidWithheld": 1
          },
          "0.8": {
            "validAccepted": 1,
            "invalidAccepted": 0,
            "validWithheld": 1,
            "invalidWithheld": 2
          },
          "0.95": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          }
        },
        "conditions": {
          "ordinary": [
            0.5997
          ],
          "warp": [
            0.9251
          ],
          "different-text": [
            0.4246
          ],
          "row-shift": [
            0.5285
          ]
        }
      },
      "landmarks": {
        "nll": 0.5288,
        "cutoffs": {
          "0.5": {
            "validAccepted": 2,
            "invalidAccepted": 1,
            "validWithheld": 0,
            "invalidWithheld": 1
          },
          "0.8": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          },
          "0.95": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          }
        },
        "conditions": {
          "ordinary": [
            0.6778
          ],
          "warp": [
            0.723
          ],
          "different-text": [
            0.0618
          ],
          "row-shift": [
            0.7377
          ]
        }
      },
      "all": {
        "nll": 0.9044,
        "cutoffs": {
          "0.5": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          },
          "0.8": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          },
          "0.95": {
            "validAccepted": 0,
            "invalidAccepted": 0,
            "validWithheld": 2,
            "invalidWithheld": 2
          }
        },
        "conditions": {
          "ordinary": [
            0.0747
          ],
          "warp": [
            0.4223
          ],
          "different-text": [
            0.0378
          ],
          "row-shift": [
            0.1159
          ]
        }
      }
    }
  },
  "gradient": {
    "analytic": -0.10916570062325524,
    "numeric": -0.10916570061247909,
    "error": 1.0776157743919157e-11
  }
}
```

Committed development/test feature files can reproduce the model without image processing: import evaluateLatent/checkGradient from sre-latent-pose-model.mjs and load sre-pose-dev-evidence.json and sre-pose-test-evidence.json. The planned full pinned-source runner will reconstruct these using the original providers.