# RRE-23a/b — First actual SRE full registration runtime trace

Executed full frozen SRE markerless-registration.js and all 22 recursively required modules through a research-only synchronous named-import loader in isolated JavaScript; no stub registration providers. Source cache on separate unmerged research/sre-pinned-source-cache branch, exact source fetched at 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913, cache head b96080d6c7f21d66c6f46182a3e30280d9d60471. Module blob SHAs retained in cache. Source cache exists solely to work around connector call limits; not a production dependency. Trace adapter wraps existing provider calls and local candidate evaluation without altering return values, ordering or policy. Includes parent/child call provenance and failed inspected poses; does not cause unexecuted paths to run or recover hypotheses discarded internally by providers. Input converted to actual RGBA working image format. First attempt with raw grayscale input was rejected by original image validation, then corrected.

Twelve synthetic geometry fixtures, two families/seeds and six conditions, supplied nominal manual corners and matching batch confirmation. No enrolled printed landmarks, semantic references, or document text in this corpus. Only one NR block, so multi-NR recovery not exercised. These are actual registration outcomes, not full profile-OMR/grading outcomes. Exact JSON parity assertion across original vs traced result. No physical capture qualification or device timing. No production changes.

```json
{
  "modules": 22,
  "rows": [
    {
      "seed": 31591,
      "family": 0,
      "condition": "ordinary",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 31591,
      "family": 0,
      "condition": "weak",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 31591,
      "family": 0,
      "condition": "blur",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 31591,
      "family": 0,
      "condition": "occlusion",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4,
        "refineNrBlockAdvisory": 2
      }
    },
    {
      "seed": 31591,
      "family": 0,
      "condition": "displaced",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4,
        "refineNrBlockAdvisory": 2
      }
    },
    {
      "seed": 31591,
      "family": 0,
      "condition": "extra",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "ordinary",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "weak",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "blur",
      "status": "registered",
      "reasons": [],
      "poses": 2,
      "verified": 1,
      "failed": 1,
      "providers": {
        "registerMarkerlessAttempt": 1,
        "measureHypotheses": 1,
        "edgePose": 2,
        "inspectPose": 2,
        "checkPrintedLandmarks": 1,
        "inspectSemanticIdentity": 1
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "occlusion",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4,
        "refineNrBlockAdvisory": 2
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "displaced",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4,
        "refineNrBlockAdvisory": 2
      }
    },
    {
      "seed": 39510,
      "family": 1,
      "condition": "extra",
      "status": "retake",
      "reasons": [
        "response-geometry"
      ],
      "poses": 4,
      "verified": 0,
      "failed": 4,
      "providers": {
        "registerMarkerlessAttempt": 2,
        "measureHypotheses": 2,
        "edgePose": 4,
        "inspectPose": 4
      }
    }
  ]
}
```
