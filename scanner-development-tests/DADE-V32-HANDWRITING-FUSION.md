# v32 — handwriting fusion and key qualification

Base v31: 1c2cee29, packaged at 2f5e9c821bdb118d82461940fd09d3d1eee0ffe2. Implementation: 6fed419e12d4cf2392308670f3b4cd2a41b99692.

## Changes
- Frozen v31 standalone reader policies remain available. Two new slot-fusion policies use relaxed older consensus and one or two unopposed Tiny OCR votes; conflicting accepted predictions abstain. These votes are correlated views, not independent classifiers.
- Spatial blank control tolerates sparse noise, rejects coherent faint ink and strong dots; two crops must qualify. A separate fused variant tests its effect.
- Row OCR joins four contrast-enhanced interiors in order and uses a bounded numeric sequence decoder. Short sequences require compatible independently inferred blank columns. This is a border-free montage, not a native continuous row crop.
- In the independent key-recovery path only, proposed writing boxes are acquired from key-specific geometry and sampled at two interior insets. Tiny OCR-only key candidates are frozen before teacher confirmation; aggregate exact/incorrect/review counts are reported after confirmation. No key answer is changed. The student-specific CNN pose geometry is not reused on keys.
- All readers remain shadow-only. Compact CSV contains student symbol predictions; aggregate JSON contains no response strings or crops. No assessment material committed.

## Qualification
All 18 targeted controls passed in an extracted-source JS harness (simulated OCR worker for integration tests). Five modified modules syntax-checked. Full browser/ONNX execution, physical key/row recognition, unseen assessment validation and offline smoke testing outstanding. The 252-entry precache manifest updates five JS and two HTML checksums; the remaining 245 asset identities match v31. No production acceptance.
