# V53 portrait scanner research preview

Baseline V52 package 99779262. Keep the V49 snapshot pinned. The portrait scanner module now includes the structural checks in the same offline asset.

## What to evaluate

Run the clean and scratch-heavy stacks using the same PDF exports as the previous trials. Compare page dimensions before comparing outcomes. Confirm the complete MC and NR counts independently. Include the previously verified cropped assessment as a control. Keep all assessment PDFs and student records out of source control.

## Changes and limits

Student MC and NR validation share one final set of numerical grids. A missing header may inherit the same-column header only between complete, evenly spaced numbered neighbours with independent support for that row from three pages. Contradictory numbers still block inference.

On a portrait key, use the alternate OCR reader if the preferred reader and row detector have no number. For a single missing end identity with a validated pose, two consecutive neighbours and complete physical measurements, leave the answer empty and require teacher verification and entry. Unverified end identities cannot contribute an automatic answer.

Use the independently fitted student-to-key transformation to search the key PDF for NR grids. Require a unique printed identity, verified structural evidence, measured sites and the existing numbered-grid fit. Reject unmatched extra proposals. A redundant incomplete proposal must coincide point by point with exactly one verified grid. Keep the existing teacher confirmation requirement.

A portrait reference preserving more printed detail can undergo independent held-out checks even if the first affine reference was rejected. The affected page cannot contribute to its own reference. All independent checks and the target registration must pass. A successful primary read is never displaced. The new print counters count trials, which can include the same page during calibration and grading.

The focused tests use generated observations, simulated regional verifier results and synthetic printed rings. They measure the recovery logic. They do not establish recognition accuracy on physical scans. No production merge.
