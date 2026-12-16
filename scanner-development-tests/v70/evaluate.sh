set -eu
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
T=../../scanner-development-tests
unset FINAL
python "$T/v70/score.py" dev
node "$T/v69-cache.mjs" "$OUT"/rows*[0-9] >"$OUT/dev"
python "$T/v70/benchmark.py" fit
python "$T/v70/score.py" final
FINAL=1 node "$T/v69-cache.mjs" "$OUT"/rows4[0-9][0-9][0-9] "$OUT"/ext*[0-9] >"$OUT/final"
python "$T/v70/benchmark.py" test
