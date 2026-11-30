# DTR development candidate — initial engineering increment

Baseline UCR 0a540ec4; source 7ce35c10. Product Owner approved DTR1–DTR6. The real key diagnostic reported 6/224, 137/224 and 180/224 geometric support; coherent MC residual drift and unrecovered NR3/4. No classroom image or diagnostic was committed.

This increment reuses the blank/scan corner marker and hit-testing helpers for the key editor, supports individual handles, selecting a corner, undo, restoring automatic geometry, restart, cancel and same-photo automatic retry. Student reset restores automatic rather than active manually edited corners.

DTR introduces a robust bounded affine residual fit across all response sites and per NR lattice, using fixed reserved correspondences and full existing geometry/identity checks. It is compared with UCR candidates; no inferred site is counted as a detected witness. The affine method is an initial comparative baseline, not a complete deformable reference-image registration implementation.

Outstanding: representative actual-image reproduction, direct reference-patch/SIFT-like baseline, expanded compact blank-reference enrollment, wider deformation qualification, browser and physical tests, independent ISTE review. No production authorization implied.
