set -eu
T=../../scanner-development-tests
export T
python "$T/v71/usps.py"
seq 0 50 250 | xargs -P 6 -n1 sh -ec '
 node "$T/v71-data.mjs" "$MNIST" "$1" 1 "$OUT/usps.bin" >"$OUT/u$1"
' _
FINAL=1 node "$T/v69-cache.mjs" "$OUT"/u[0-9]* >"$OUT/usps"
