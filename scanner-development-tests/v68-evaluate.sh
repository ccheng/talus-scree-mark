set -eu
T=../../scanner-development-tests
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
node "$T/v68-cache.mjs" "$OUT"/rows* >"$OUT/dev"
DROP=1 node "$T/v68-cache.mjs" "$OUT"/rows* >"$OUT/drop"
for family in continuous stitched normalized cnn hog glyph physical; do
 OMIT=$family node "$T/v68-cache.mjs" "$OUT"/rows3[0-4]* >"$OUT/$family"
done
python "$T/v68-fit.py" "$OUT" fit
# Freeze selection and calibration before any qualification run.
printf 'export default %s;\n' "$(cat "$OUT/model")" >scanner-weights-v68.js
FINAL=1 node "$T/v68-cache.mjs" "$OUT"/rows4* "$OUT"/ext* >"$OUT/final"
python "$T/v68-fit.py" "$OUT" test
node "$T/v68-verify.mjs" "$OUT" "$OUT"/rows4* "$OUT"/ext*
