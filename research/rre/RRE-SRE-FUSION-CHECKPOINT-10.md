# RRE–SRE fusion checkpoint 10 — quality-conditioned pose fusion and weak/erasure training controls

Authorized RRE-23a–h, LSDE on leave. Research only; no production changes, model selection, merge, deployment or Batch E. Frozen product source 6b2d9ed6432a4eb92594ce0fd9b7729f06a3a913.

## Geometry
Implemented continuous printed-landmark reliability (peak strength, peak margin, search boundary; missing evidence gets zero) and arithmetic/geometric interpolation between fixed joint and ring-only posteriors. This is an engineered heuristic, not a calibrated probability of reliability, not a learned mixture, not an identity acceptance gate. The joint/ring models are different fits with overlapping evidence. The formula is not a conditional independence claim. Quality ramps selected before fresh family runs from existing SRE quality checks; family 24 diagnostic informed the hypothesis.

Fresh procedural families 25–30, fixed four-sheet training, 169 translations. Fixed joint vs adaptive geometric posterior mean errors: .0541/.0541, .0680/.0680, 2.4493/.0870, 2.6948/.0494, .0513/.0112, 1.6547/1.6547 pixels. Alpha values: 1, 1, 0, 0, 1/6, 1. Both full mask cases recover the ring mean but have broad distributions (mass within 1px .3842/.3696), not calibrated certainty. Partial mask geometric better point error but lower mass within 1px than fixed joint (.4254 vs .5992); do not choose on point error alone. Outside support retains edge mass .9914; reliability weighting cannot recover absent hypotheses. No recognition-stage test of these new distributions yet. Mask synthetic, no wrong-layout/identity acceptance evidence.

## Weak mark / erasure
Known geometry (oracle for isolation) actual pinned SRE/CPAS features, procedural families 31–34 additional train, 35–36 calibration, 37–40 test. Weak and ghost amplitudes overlap substantially; ghost texture modulated synthetically. No claim of realistic physical erasure; labels are generator intent. Compare frozen 196/84 train/cal to matched standard and overlap augmentation (252/112 both). Test 56 groups across four sheets: 32 normal, 8 genuine blanks, 8 weak, 4 ghost, 4 multiple. At .95 cutoff frozen 38 correct/1 wrong false blank/17 review; both augmented 38/0/18. All 32 normal accepted correctly by all three, 5/8 true blanks correct, 1/8 weak correct; all ghost and multiple review. At .99 fixed 33/0/23, standard 36/0/20, overlap 35/0/21. Specialized augmentation did not outperform matched standard. Both augmented arms also receive new calibration data, so improvement over frozen cannot be attributed exclusively to training. Need fixed-training expanded-calibration ablation, stronger representations and physical weak/erasure examples. Avoid claiming that intent is always inferable from the final image. No independent reserve after inspection.

## Reproduction
Executed actual isolated JS experiments, pinned source blob hashes checked through repository fetch. Added Node replay runner (not independently executed in Node or CI). See sre-quality-conditioned-pose.mjs / results JSON and sre-weak-erasure-controls.mjs / results JSON.
node research/rre/verify-sre-quality-weak.mjs /path/to/frozen-SRE-checkout

## Next
1. Compare calibration-only, richer weak/erasure features (shape, stroke texture, signed differential ink, local print/mark contrast, uncertainty), explicit ambiguous-response hypotheses. Use independent new cases; physical data needed before qualification. Treat optical indistinguishability as review, not forced intent inference.
2. Quality-conditioned per-witness factors and learned provider reliability on larger independent geometry controls, both-provider failures and contradictory high-quality observations; evaluate posterior calibration and recognition, not only mean error.
3. Adaptive support expansion with unknown/insufficient geometry mass, full perspective/local deformation and separate identity/observability.
4. Continue remaining full NR semantic and structural knowledge, complementary experts, independent RRE-23h qualification.
