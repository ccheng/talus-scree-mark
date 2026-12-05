# R8b closeout — multiscale and adaptive directional continuity
Source 374cf1a0a4b2c0fe502c1fa0eb382b3c63317784; successful run 47473290479, job 145526729787. R8a and R123/R4 regression runs 47473290423 and 47473290411 passed. Per-page and calibration log records archived in R8B-RESULTS.json. All 22 poses registered; raw detector matched every site on all six new holdouts under its scoring tolerance.
| Arm | New holdout correct/51 | False | R8a test correct/25 | False | Familiar regression correct/36 | False |
|---|---:|---:|---:|---:|---:|---:|
| R123 |48|40|24|11|35|3|
| R123+R4 |49|30|24|11|36|1|
| Geometry |28|54|19|42|31|14|
| Six-step calibrated |26|13|23|1|36|0|
| Multiscale calibrated |23|15|22|2|33|0|
| Adaptive calibrated |23|5|23|1|34|0|
All learned calibrated arms match 10/10 holdout NR; MC respectively 16/41, 13/41, 13/41. All 51 true groups represented in the common candidate pool. The difficult no-response page alone accounts for 6/13, 6/15, 4/5 false learned discoveries. Adaptive reduces false discoveries but has poor MC recall. No feasible challenge cutoff for any arm; 25 native hypotheses were unscored on the new holdout, including many NR-row fragments/short rows. Exact mechanism requires audit, not assumed. No replacement occurred. Additive alternatives 50/51 with 48,50,41 false respectively; not an improvement in false discovery. Raw six-step 37/51,16 false; raw adaptive 30/51,8 false. No integration.
R8c approved: separate type classifiers, explicit features even for partial native hypotheses, context evidence, global conflict optimization, count constraints as optional review controls, separate new training/calibration families and fresh holdouts. R8a/b tests reused only as known regression, not fitting. Synthetic geometry matches do not prove symbol order, writing-box correctness, real-world semantics or grading. No independent or physical-device qualification. No app changes.
