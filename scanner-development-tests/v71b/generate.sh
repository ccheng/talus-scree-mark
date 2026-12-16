set -eu
T=../../scanner-development-tests
export T
python "$T/v71b/usps.py"
seq 0 50 950 | xargs -P 6 -n1 sh -ec '
 node "$T/v71b-data.mjs" "$MNIST" "$1" 1 "$OUT/b71.bin" >"$OUT/brow$1"
' _
FINAL=1 node "$T/v69-cache.mjs" "$OUT"/brow[0-9]* >"$OUT/bdev"
