set -eu
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
for name in 324-svm 340-svm 324-64 340-32 340-64 340-64-32;do
 python train.py "$1" "$name" &
done
wait
