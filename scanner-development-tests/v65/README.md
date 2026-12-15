# V65 public handwriting experiment

Use Mark by recurring bubbles, then Prepare handwriting PDF and JPEGs. Inspect the normalized slot scores and the compact CSV comparison field. FFN and linear SVM predictions have no grading authority. The JSON carries aggregate counts and combined HOG inference time. Both models share the same feature vector. Agreement is correlated.

## Reproduction

Run from this directory with Node 24.24, Python 3.12, NumPy 2.3.5, SciPy 1.17, scikit-learn 1.8 and Pillow 13. No private inputs are allowed in training, selection or calibration. Point MNIST at the four public IDX gzip files. samples.py verifies their exact hashes. Use a fresh scratch directory for OUT and keep it outside Git.

```sh
set -eu
export PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1
python samples.py "$MNIST" "$OUT"
for split in train valid cal clean degraded; do
  node features.mjs "$OUT" "$split"
done
sh fit.sh "$OUT"
python evaluate.py "$OUT"
node verify.mjs "$OUT"
```

The first 50,000 MNIST training digits train the models. The next 5,000 select the model by 13-class accuracy and the final 5,000 fit a scalar temperature to each model by log loss. Each split adds 10% of its digit count per synthetic class (dot, blank and random strokes). Mixed samples randomly vary angle, size, offset, contrast, blur and noise. The four FFNs use a fixed 22 epoch budget, not a convergence criterion. Two linear SVMs use the same splits. Inference uses signed 16-bit coefficients, a scale per layer and no stored examples. The 340 features comprise the existing 324 HOG features and 16 geometric, intensity and crop measurements. The exported JS includes the validation-leading FFN and the best linear control.

## Interpretation

Results in results.json count top classes before four-slot validity checks. Clean and degraded conditions reuse the same 10,000 official test digits, each adding 3,000 synthetic controls from the generator family used for fitting. The existing CNN includes its digit/dot/blank/other gate. It receives the same normalized 38 by 38 pixels, while the augmented models also use original-frame geometry. Its historical training split is unverified. Comparisons measure these pipelines, not architecture alone.

| Reader | Clean digits | Degraded digits |
| --- | ---: | ---: |
| Existing CNN with gate | 9748 | 9599 |
| HOG linear, 340 | 9873 | 9745 |
| HOG FFN, 340 to 64 to 32 to 13 | 9854 | 9742 |

The FFN led on mixed validation controls (6369/6500), while the linear model led on held-out digits. Both HOG models returned the same incorrect class on 140 degraded digits. The FFN and CNN shared 76 identical errors. Temperature scaling improved ten-bin expected calibration error on the degraded condition but slightly worsened it for the FFN on clean inputs. The confidence figures describe these samples only. No thresholds or acceptance policy were derived for physical scans. New physical evaluation must include repeated digits, disagreements, genuine blanks, decimals and erasures. Keep those evaluations separate from model development.
