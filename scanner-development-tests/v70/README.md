# DADE V70 pretrained CNN comparison

**Keep V69 deployed.** The selected tsilva CNN improved four-position recognition on both public benchmarks. The boosted ensemble also proposed more wrong responses than V69 at the independently calibrated cutoffs. It failed the promotion rule. This branch contains a development experiment and aggregate results only.

| Public source | Reader | Exact rows | Correct proposals | Wrong proposals | Withheld |
|---|---|---:|---:|---:|---:|
| MNIST | Frozen V69 | 1919/2000 | 336 | 0 | 1664 |
| MNIST | Retrained control | 1926/2000 | 1442 | 9 | 549 |
| MNIST | Control plus tsilva | 1956/2000 | 1544 | 12 | 444 |
| scikit-learn | Frozen V69 | 389/512 | 21 | 0 | 491 |
| scikit-learn | Retrained control | 375/512 | 214 | 23 | 275 |
| scikit-learn | Control plus tsilva | 402/512 | 224 | 13 | 275 |

The logistic screen selected tsilva with 981/1000 validation rows versus 967/1000 without a specialist. In the boosted comparison, adding its ten scores corrected 34 MNIST rows and spoiled 4 vs the retrained control, a net gain of 30. On scikit-learn it corrected 42 and spoiled 15, gaining 27. Against frozen V69, the respective gains were 44 − 7 = 37 and 39 − 26 = 13. The latter comparison is inconclusive on its own (paired p = 0.136).

At digit sites the specialist alone got 5982/6051 on MNIST versus the original CNN's 5728, but only 1286/1541 on scikit-learn versus 1343. The ensemble benefited even where the specialist alone did worse. The original CNN retains separate blank, other and decimal outputs.

The challenger's calibration sample yielded 792 correct proposals and zero wrong at the 0.95 floor. That result did not transfer. Its qualification error among proposals was 12/1556 for MNIST and 13/237 for scikit-learn. As a post hoc check, restricting its ranking to the same number of proposals as V69 yielded zero wrong among the top 336 and top 21 respectively. This comparison measures ranking at a known volume. It supplies no deployable cutoff. A future calibration experiment needs new qualification data. No private samples were used.

## How the comparison works

See [the decision rule](PROTOCOL.md), [selection results](selection70.json) and [qualification results](qualification70.json). All five models were loaded from public ONNX weights. The numbers below are input checks on clean, isolated MNIST digits before generating the test sheets.

| Model | Bytes | Correct of 600 |
|---|---:|---:|
| [tsilva](https://huggingface.co/tsilva/mnist-classifier-cnn) | 1154524 | 598 |
| [Acciolyyy LeNet5](https://huggingface.co/Acciolyyy/lenet5-mnist-unb) | 248501 | 592 |
| [vtemplier LeNet](https://huggingface.co/vtemplier/LeNet_MNIST) | 249889 | 589 |
| [Model Zoo FP32](https://huggingface.co/onnxmodelzoo/mnist-12) | 26143 | 593 |
| [Model Zoo INT8](https://huggingface.co/onnxmodelzoo/mnist-12-int8) | 10969 | 593 |

The four-position experiment includes repeated digits, blanks, decimals, crosses, interior gaps, random rotations, scaling, translation, shear, contrast changes and noise. The packaged readers process synthetic sheets before the new models see any crops. Only the fusion classifiers and row estimators are fitted. The existing CNN can predict decimal, blank and other. External models must always choose a digit, so the isolated comparison uses digit sites only. Full-row exactness includes all four positions and invalid controls. A proposal is a diagnostic transcription after abstention. It cannot authorize grading.

In the JSON, confused gives counts by true row and predicted column ordered 0–9, decimal, blank, other. existingDigitOnly forces the original CNN to choose among its ten digit scores. fixes and breaks are relative to the unrestricted original CNN. errorPhi measures correlation between binary error indicators. Paired triples give wins, losses and a two-sided paired p-value. Proposal triples give correct, wrong and withheld. CPU timings include model calls with different batch sizes under concurrent load. They are unsuitable for estimating phone latency.

## Reproduction

Run from alberta-scanner-test/src in a development checkout with Node 24.24.0, @napi-rs/canvas 0.1.100, NumPy 2.3.5, SciPy 1.17.0, scikit-learn 1.8.0 and onnxruntime 1.32.0. Export MNIST pointing to the two public t10k gzip IDX files. Set OUT and MODELS to separate empty absolute scratch directories outside Git. Use a fresh OUT for each run and only load the locally generated training artifacts. The first command fetches and verifies pinned models. The remaining work runs locally.

    T=../../scanner-development-tests
    python "$T/v70/models.py"
    sh "$T/v70-run.sh"
    sh "$T/v70/evaluate.sh"
    sh "$T/v70/check.sh"
    python "$T/v70/verify.py" "$OUT"
    python "$T/v70/coverage.py"

The offline WASM check compared the first 20 development slots per model with CPU inference. All five matched on all 20 top labels. It uses Node and the shipped WebAssembly assets. No phone performance or physical scanner qualification is implied. The scanner suite passed 731 of 743 tests on both V69 and V70 with the same 12 failures.
