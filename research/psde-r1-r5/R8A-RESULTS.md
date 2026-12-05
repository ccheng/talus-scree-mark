# R8a closeout — bounded positive feasibility
Run 47467675199 (job 145508414083), source 402dcece1e5dcef9f975899e0bf57a3287c2d566, success. Existing R1–R4 controlled regression run 47467675369 passed. Raw log-derived per-page records archived in R8A-RESULTS.json. All 16 poses registered. No production changes.
| Arm | New test matched/25 | False | Familiar regression matched/36 | False |
|---|---:|---:|---:|---:|
| R123 |24|11|35|3|
| R123+R4 alternative |24|11|36|1|
| Geometry |19|42|31|14|
| Basic raw |25|4|36|0|
| Basic calibrated |7|0|17|0|
| Directional raw |23|5|36|0|
| Directional calibrated |23|1|36|0|
| Nonoverlapping hybrid |25|11|35|3|
Calibration directional 25/26 with zero false, basic 11/26 with zero false. Directional 31 SVM weights/intercept (plus train-fitted scaler); 6-neighbor horizon. Entire held-out NR 5/5, MC 18/20; negative page 0 false vs R123 5. All matched groups meet site-set completeness under geometric matching tolerance, not necessarily correct symbols, radii, writing boxes or profiles. Candidate pool contains a valid group for every truth item on the four test and three familiar pages. R4 supplied correct counts, learned candidate pool incorporates R4/native groups; no claim of standalone replacement. Basic raw has higher recall than directional calibrated but more false groups. Strictly additive hybrid cannot retract spurious native groups or resolve overlapped missing NR. No independent assessor or physical captures. Small correlated synthetic layout population, not production accuracy estimate. Next R8b controlled multiscale/gap-tolerant features and explicit review alternatives on new layouts, preserving locks and originals.
