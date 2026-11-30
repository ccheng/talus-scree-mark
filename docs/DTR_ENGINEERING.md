# DTR development candidate — initial engineering increment

Baseline UCR 0a540ec4; source 7ce35c10. Product Owner approved DTR1–DTR6. The real key diagnostic reported 6/224, 137/224 and 180/224 geometric support; coherent MC residual drift and unrecovered NR3/4. No classroom image or diagnostic was committed.

This increment reuses the blank/scan corner marker and hit-testing helpers for the key editor, supports individual handles, selecting a corner, undo, restoring automatic geometry, restart, cancel and same-photo automatic retry. Student reset restores automatic rather than active manually edited corners.

DTR introduces a robust bounded affine residual fit across all response sites and per NR lattice, using fixed reserved correspondences and full existing geometry/identity checks. It is compared with UCR candidates; no inferred site is counted as a detected witness. The affine method is an initial comparative baseline, not a complete deformable reference-image registration implementation.

Outstanding: representative actual-image reproduction, direct reference-patch/SIFT-like baseline, expanded compact blank-reference enrollment, wider deformation qualification, browser and physical tests, independent ISTE review. No production authorization implied.

## Second increment
Existing normalized cross-correlation patch descriptors now enroll supplemental distinctive print corners outside answer ink and numerical writing areas, without a new storage format. Direct patch matching is compared at the leading content pose with held-out patches. MC rows in the same column are fit as a coherent affine region, including predicted positions for unsupported rows; full raster and semantic verification still governs authorization. Landmark verification checks the actual affine displacement at each site. These changes retain legacy profile compatibility; existing profiles do not acquire the supplemental patches unless re-enrolled. 

## Comparative photographic qualification
The public synthetic CER sheet is locally warped at the pixel level (coherent MC drift and separate NR shears/scales), then independently photographed through the existing camera simulator. The CI harness compares the exact UCR source commit with DTR on identical fixtures, tests automatic and manual paths, prohibits confidently wrong suggestions, and requires rejection of the altered digit-row layout. The benchmark is not evidence of real iPhone accuracy. It reports actual registrations and exact answers; no improvement is assumed in advance.

## Corner UX refinement
The key editor now caches its downsampled canvas through the existing blank-editor image helper instead of allocating the full-resolution raster during each drag. The student editor gains the same individual-corner select, undo, start over and automatic retry operations. The key browser test explicitly verifies that only one selected corner changes and undo restores the exact original coordinates.

## DTR5 corrective cycle
Run 49 exposed false landmark conflicts after all five valid paths achieved 224/224 raster support. The old checker associated each printed patch with every refined block within 70pt, incorrectly extrapolating distinct local models across neighboring regions. The correction groups jointly fitted rows, assigns each patch to a unique spatial region before inspecting pixels, and correlates in the actual affine frame; ambiguous boundary and distant patches cannot vote against a local fit. The legacy translation-only path remains unchanged. The rejection diagnostics now distinguish identity failure from verified geometry. The photographic gate requires all five valid paths to register, at least 70 exact responses across them, zero confidently wrong suggestions, and rejection of all wrong-row controls. Qualification pending.

Run 50: three moderate valid paths registered with 53/54 exact responses (no wrong suggestions); two stronger paths reached 224/224 but remained rejected by four left-MC printed landmark conflicts. All three invalid paths rejected. The follow-up bounds local landmark extrapolation by the enrolled patch half-width plus the minimum feature separation (17pt), preserves the conflict threshold, adds per-landmark conflict coordinates and a raster positive/negative identity test. The strict end-to-end gate is unchanged and now also requires 14 exact responses per successful path. No real photograph tested.
