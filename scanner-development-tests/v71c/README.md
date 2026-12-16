# V71C classroom comparison and form handling experiment

Research only. No production scanner imports this code. The current recurring scanner still uses a binary peer-print decision.

## Proposed teacher workflow

At key confirmation, show the key and a student preview, question counts, page count and any observed version information. Confirm once that the entire stack uses this key and question order. Reset confirmation whenever the key, mapping or stack changes. Keep an explicit form identifier separate from the answer pattern. Never infer form identity from agreement with correct answers or the class average.

A known shared sheet with no identifying fields can proceed on this confirmation. Lack of peers is inconclusive. A damaged expected identifier or inconsistent peer print needs page review. A clear version conflict needs separation or a corrected key. A missing question mapping holds every dependent grade. Failed registration holds the affected page. Continue measurement where possible and keep points empty on held records. A provisional result still passes through all ordinary response checks.

The simulator consumes explicitly classified evidence. The Boolean output of verifyPrint cannot distinguish inconclusive from contradictory evidence. Do not wire false directly to inconclusive. The V71B printed code was synthetic. Unmarked shared sheets cannot reveal hidden variants.

## Local paired audit

Use the same representative sheets for unaided and assisted marking. Freeze the software, supported formats, review procedure and comparison criteria before evaluation. Balance which workflow comes first across batches, conceal previous decisions and independently adjudicate disputed items plus a random sample of agreements. A full truth vector needs a verified reference for every included item. Avoid treating the first human pass as truth. Retain ambiguous cases for adjudication and count unresolved decisions separately.

Pass one object per sheet to paired(sheets). Fields truth, human and assisted are matched arrays of binary item points. Only human and assisted allow null for unresolved items. review is a Boolean array identifying assisted review. Include humanSeconds and assistedSeconds covering setup, checking, corrections and recording, allocating shared time once. Keep data local. Report score-changing errors and offsetting errors separately. For comparisons use complete sheets, and estimate uncertainty by resampling whole independent batches. Report pending sheets and time separately. The helper counts outcomes and does not decide promotion.

Do not promote unattended marking from these controls. For supervised use require correct mapping and held-page exports, no known unresolved systematic failure on supported layouts, a paired physical comparison of final grading errors and reduced total teacher time. Agree the acceptable excess risk before testing. No classroom measurements or universal human error rate are assumed.
