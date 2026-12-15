set -eu
T=../../scanner-development-tests
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
node "$T/v69-cache.mjs" "$OUT"/rows* >"$OUT/dev"
python "$T/v69-fit.py" "$OUT" fit
{ printf 'export default ';tr -d '\n' <"$OUT/model";printf ';\n'; } > scanner-weights-v69.js
FINAL=1 node "$T/v69-cache.mjs" "$OUT"/rows4* "$OUT"/ext* >"$OUT/final"
python "$T/v69-fit.py" "$OUT" test
node "$T/v69-verify.mjs" "$OUT" "$OUT"/rows4* "$OUT"/ext*
