# UX-R1 — source audit

Pinned published preview 7feb6de424deb9752a3e4db82c07b0be98db75f4; matching authoring source a4f562cb41f5e0ebc262063417f11585e24b2f10, release 3b8954ad31a1712107666b77. High-resolution import branch is a separate ongoing engineering effort; no changes to any development branch. Reviewed app/index.html, profile-editor saveBlocker and finish, profile-workspace actions and save flow, recognition-view controls, user screenshot and registration report. No live device interaction in this cycle.

Static HTML counts (including conditionally hidden controls, not simultaneous visibility):
| scope | buttons | inputs | selects | textareas | details |
|---|---:|---:|---:|---:|---:|
| entire page | 85 | 40 | 14 | 2 | 12 |
| template editor | 40 | 31 | 6 | 0 | 4 |
| grading section | 22 | 4 | 7 | 2 | 5 |

The two editor details "Enter box coordinates" and "More grid options" are open by default. Capture precedes profile selection; preview comparison precedes recognition status; key is a separate form in grading; results are below setup and capture; grade correction uses a separate question selector and answer field. Profile workspace starts/resumes batch and invokes capture request; setup clears active batch. Current save guards prevent unresolved provisional NR, numbering conflicts, unresolved regions, pending edits, stale discovery, incomplete scope and missing name. These are legitimate safeguards, not controls to remove. Key scan is a proposed workflow, not established existing product functionality. No measured teacher time or observed tap/scroll count: static control inventory is not a usability test.

Priority: P0 protect setup/marking/recovery from unrelated controls; P0 review by exception with no ambiguous grading; P0 retain pending captures and correct key/profile revision; P1 visual contextual template correction; P1 advanced research controls separate; P1 clear offline/local-storage state; P2 routine defaults without restricting existing capabilities.
