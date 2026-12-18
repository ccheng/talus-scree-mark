# V83.9 investigation — registering confirmed templates

Research only against development 71241f03e4ec8a8e58868db44d5e16ede37b31ea. No reader, deployment, grade or stored profile changes. Run `node investigate839.mjs` from the Desk directory with the pinned v73 sibling. The fixture is generated and has no dependency on classroom data. Key and student answers deliberately differ.

## Where registration is lost

* unified80.js prepare builds key blocks and a recurring pool. Only a reconciled numbered layout with MC rows can populate model.student. profile81.js refine can add recurring positions without creating this ordered map.
* locate calls registerStudent first. regions78.js requires discovery before alignment. The single-grid and pooled repair attempts both feed back into full discovery. They can restore an individual site and still lose the page. The final fallback requires a saved student layout and rejects any non-MC/NR block before calling register or recover.
* The direct V73 register function sends every matching pair to fitGridAffine. That fitter rejects more than 256. The V78 align path already limits the fit to distributed anchors before checking every position. Removing the mixed-page guard alone is insufficient.
* The V48 template experiment depended on upstream registration and was diagnostic. See scanner-development-tests/DADE-V48-TEMPLATE.md. It does not rescue a page rejected before registration. Preserve independent checks of printed features and uncertainty at target sites.
* held83.js records the first broken run and final error. It cannot distinguish a rejected projection from a successful projection followed by a second discovery failure. The export cannot identify which local pixel test failed.

## Controlled comparison

The harness passes a saved block map and a three-sheet recurring pool to the V83.8 locator. The comparison uses nearby visible sites, a bounded fit with the existing affine solver and held-out rows, then applies the transform to every original slot and calls the existing read function. No key answers enter the fit. Input is translated by five pixels. No perspective, real handwriting, scanner noise distribution or physical qualification is implied.

| Synthetic condition on each of two layouts | V83.8 | Coordinate measurement only |
|---|---|---|
| Clean | Registered | Correct |
| Narrow stroke attached to a filled bubble | Recovered | Correct |
| Broad stroke attached to a filled bubble | Incomplete panel | Correct |
| Missing bubble | Incomplete panel | Affected NR unknown |
| Missing panel | Region count or no answer regions | Affected NR unknown |
| Additional MC block | Region count | Expected readings correct, extra block missed |
| One panel shifted a column | Insufficient registration support | Affected NR unknown |

The broad stroke produced 23 supported radial samples of 32. Adding a missing circle to discovery requires 24. The ordinary measurement aperture at an already located position requires 18. This is a reproducible mechanism, not a measurement of a classroom scan. In this case all 82 and 24 held-out sites agreed on the two pages. A missing grid also passed the reduced global fit on other marks. Therefore a fit alone must never authorize acceptance.

The large synthetic layout has 24 × 4 + 5 × 42 = 306 response sites before its name grid. Perfect correspondences reproduce the fit limit at 257. The small layout has one NR panel and five score strips. Its single NR cannot supply three independent row groups when represented as one flattened panel. Keep physical rows as registration units, including distributed printed features outside the answer area.

## Recommended implementation gate

1. Preserve the teacher's confirmed version, page and item order. Keep a linked student template if student and key geometry differ. Build it from approved real observations with distinct-source checks. A confirmed form need not be redetected from scratch when adding a sheet.
2. Use existing context rejection, pose solvers, distributed anchor selection and print checks. Require support across the page and inside each region. Keep unmatched structural evidence for wrong-form checks. Check residuals on unselected and held-out sites. A dense name grid cannot substitute for the response regions.
3. Measure student ink at transformed coordinates. Preserve slot identities, blank versus unknown, uncertainty and teacher decisions. If only one response lacks support, queue that response with its image. Retain page holds for contradictory or insufficient geometry, wrong versions, missing regions or extra lanes. Keep discovery for initial enrolment, explicit remapping and independent structural checks.
4. Before any grading change, compare both paths locally in read-only mode. Export only counts, method, failing checks and aggregate residuals. Record attempted stages, profile availability, candidate counts, bounded fit and holdout coverage per block, projection rejection categories, subsequent discovery and print vetoes. No per-slot ink, answers, identifiers, images or grades. Require physical wrong-form, shifted-block, damaged-grid and identical-layout different-version controls. The comparison harness intentionally has no authorization path.
