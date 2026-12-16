set -eu
# Start from alberta-scanner-test/src with MNIST and OUT exported.
T=../../scanner-development-tests
export T
python "$T/v68-external.py" "$OUT/public.bin"
seq 0 50 4950 | xargs -P 7 -n 1 sh -ec '
 n=$1
 node "$T/v70-data.mjs" "$MNIST" "$n" 1 >"$OUT/rows$n.tmp"
 test "$(wc -l <"$OUT/rows$n.tmp")" = 100
 mv "$OUT/rows$n.tmp" "$OUT/rows$n"
' _
seq 0 50 250 | xargs -P 6 -n 1 sh -ec '
 node "$T/v70-data.mjs" "$MNIST" "$1" 1 "$OUT/public.bin" >"$OUT/ext$1"
' _
