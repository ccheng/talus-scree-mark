# v30 — compact audit and handwriting qualification

Base v29: 4fe4e871. Implementation: 2bb7caa0c5dad2dc78d727bb0012d1c64dc27907.

Default compact recognition audit has one row per registered question and one placeholder per unreadable page. It retains reader decisions, strict handwriting results, per-slot pose evidence and alternative shadow readings, not repeated per-bubble measurements. Forensic audit retains the original format and must be opted into before marking; generated only on download. All exports except aggregate diagnostic JSON contain confidential responses.

The unchanged strict handwriting reader requires two confident local sampling poses to agree. New comparison-only readers test each local pose independently, the registered global page pose without local warp, and a relaxed two-pose consensus (.65 digit/.80 decimal/.85 blank thresholds, experimental and uncalibrated). No new reader changes operational grades or review state. The compact audit retains each pose's top two labels and confidence and bounded crop brightness/ink/edge-ink metrics, never raster crops. Aggregate JSON reports failure-mode and completion counts and compares alternative reader decisions if a confirmed reference is provided.

Qualification: all nine committed targeted tests passed in the extracted-source JavaScript harness; seven changed modules passed source syntax checks. Full module/browser regression, on-device memory and physical accuracy remain outstanding. No confidential input files committed. 252-entry offline manifest updated for seven JS and two HTML files; 243 other asset identities unchanged from v29.

No production grading authorization.
