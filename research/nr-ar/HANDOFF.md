# NR-AR1–5 — PSDE engineering handoff (development candidate)

Baseline: develop 87c7d068d52927774a91f9b985f9afd1a8c74a91 (shell 8800e872). Research branch only. No application deployment, merge, or beta promotion.

## Findings

The current CR1 path in app/src/psa-nr/semantic-corrective.js reconstructs a digit lattice from classified glyphs before obtaining structural corroboration. auditGeometry requires >=24 semantic witnesses, >=8 rows, all four columns, stringent geometric residuals. discoverCorrective blocks uncertain glyph sites, and guardedMapping admits only a fully supported provisional-review result. The same admission path therefore constrains the production of a teacher-verifiable overlay. This is a source-level diagnosis, not a reproduced classifier trace from the original camera raster. app/src/semantic-page-recovery.js already localizes conflicts and rectifies a region, providing a natural integration point. Separately, fitAlbertaAnchors expects TL, TR, BL, left decimal (not four digit corners), and can throw on pitch, decimal offset, retained observations, bounds, or overlap; the user's actual error is not reproduced.

## Candidate

lattice.mjs exports recoverLattice(gray,width,height,bounds,{prior}). It evaluates radial contrast maps for several bubble sizes, searches a bounded affine four-column/ten-row lattice, includes paired inner decimal evidence in the objective, refines local centers, rejects competing/weak lattices and visible extra rows, and separates estimated printed ring radii from conservative non-overlapping mapping radii. A sibling model supplies normalized pose parameters as a seed, never as acceptance evidence. No glyph model, external network, OCR, or runtime dependency.

Output is review-only or unresolved. The 0..9 labels are structural assumptions, not classified printed symbols. All choices are inferred; automaticAcceptance is false. Radius and region constraints do not establish semantic identity or scoring safety. No hard semantic lock is removed. No grade authorization.

## Executed evidence

Node 22, test.mjs: four positive mock fixtures (normal, vertical translation, affine skew, fade+noise) recovered 40 positions and two decimal candidates; max center errors versus mock truth 0.827, 0.827, 1.219, 1.054 px. Six negative controls (9 rows, 3 columns, blank, lines, 11 rows, missing decimals) unresolved. Initial candidate incorrectly proposed a 10-row lattice inside an 11-row fixture; extra-row gate added and test rerun. Mock fixtures are authored rings, not independent photographic qualification.

Private in-session evaluation: PDF embedded 649x840 rendered application preview, not raw camera raster. Approximate NR region boxes manually supplied, no individual bubble positions/taps; overlay present on NR4, not on NR1–NR3. Each of NR1–3 produced 40 digit and two decimal proposals (36,40,40 lattice sites above provisional ring-evidence cutoff). NR4 already teacher-confirmed in the app; overlay-contaminated NR4 raster also produced a candidate but is not an independent positive control. Visual inspection shows plausible but imperfect center/radius alignment, no ground-truth geometric or grading accuracy claim. Four extra conditions per missing block (sibling seed, padded crop, tighter crop, padded+seed) all produced proposals (12/12), maximum center drift 2.95 px relative to the base result; transfer seed alone made no change on nominal crops. Therefore no demonstrated benefit from transfer on this case. Timings ~0.48–0.52 s per nominal region in Node, not iPhone. No private sheet, raster, ROI coordinates or overlay committed. No independent ISTE/IRE evaluation available in this session.

Reproduce mocks: node research/nr-ar/test.mjs. Blob hashes were compared against the executed local files: lattice 025403d7174dc8fd7556817972daf7b757b73d12; test 6699dffc318a2ab97adcd0c1785b615af4d45441.

## Integration and verification recommendation (subject to PO authorization)

LSDE should integrate as an automatic, region-local proposal fallback in semantic-page-recovery.js after ordinary discovery, reusing existing rectified grayscale pixels and obstacle/exclusion checks, in a worker with bounded resolution and cancellation. Convert pixel coordinates and radii back to page units; map four slots with ten digits and two inner decimals, validateAlbertaMapping and existing profile creation checks; retain inferred provenance and show complete orange provisional overlay. Never convert positive contradictory glyph evidence into a normal review or silently clear semantic locks. Missing evidence is distinct from positive contradiction; any change to admission behavior requires explicit teacher verification of printed order and question identity, and independent verification. Do not use geometry-only candidates for completed-sheet registration or grading without all existing confirmation and profile rules. Existing successfully mapped blocks stay unchanged. If local evidence fails, test verified sibling seed and permit teacher correction only thereafter. Keep hard rejection, numbering, exclusions, offline/privacy safeguards.

Before release: exact detected-region bounds and source-resolution photographic testing on PO sheet in local app, realistic varied layouts/fonts/sizes/decimals/row order, distractors incl. swapped digits and identical geometry, crop jitter and missing/extra rows, worker performance on iPhone, existing MC/NR and grading regression, explicit review confirmation. Improve fit stability and robust radius/center estimation where required; the observed crop drift is material at small bubble sizes. Independent ISTE must test a withheld set; no beta or merge authorized by this handoff.

## Disposition

NR-AR1 source analysis complete; NR-AR2 working bounded geometric candidate; NR-AR3 normalized transfer seed implemented but incremental benefit unproven; NR-AR4 native JS research module and harness delivered; NR-AR5 self-tests and documented handoff delivered, independent qualification remains outstanding. Do not represent this as a product fix yet.
