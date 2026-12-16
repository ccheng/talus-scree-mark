# V72 offline handwriting comparison

The recurring scanner runs the frozen tsilva digit specialist on four isolated frames. The V70 character stack combines those ten scores with V69 features. The V71B padded hybrid and physical-blank hybrid each arbitrate between two complete legal handwriting candidates. All three remain diagnostic only. The local handwriting audit and recognition CSV include the comparisons. Shared diagnostics carry counts and timing only.

## Verification

Using only the public V71B generated rows, a phone-width Chromium session installed the preview, went offline and reloaded. All 2000 rows matched Python for V70 and both hybrid transcriptions and proposal decisions. The maximum observed absolute score difference was 0.00603. This is decision parity on this corpus only. The last 1000 held-out rows reproduced 732 V70 proposals (12 wrong), 223 padded proposals and 157 strict proposals (zero observed errors for both hybrids). This replays the research benchmark and does not independently establish accuracy on physical scans.

The first 100 generated rows also ran through the scanner acquisition and handwriting path with V72 required. Their pre-existing reference fields were byte-identical to the original V71B run. The grade isolation regression verifies that even a matching hybrid proposal cannot award credit.

## Reproduction

Follow V71B with the original V70 working directory. Run the following from scanner-development-tests to reproduce the frozen weights and reference results from local development artifacts.

    python v71b/stack.py --export

From alberta-scanner-test/src with MNIST, OUT and MODELS set as before, run

    VERIFY72=1 node ../../scanner-development-tests/v71b-data.mjs "$MNIST" 0 1 "$OUT/b71.bin" > "$OUT/full72"
    cmp "$OUT/brow0" "$OUT/full72"

From alberta-scanner-test serve the unmodified package on 127.0.0.1 port 8321. With Playwright and @sparticuz/chromium installed, run the following from that same directory. Only public rows are used.

    node ../scanner-development-tests/v72/browser.cjs

Do not regenerate any immutable deployed release. Model provenance and license are included in assets/tiny-ocr/tsilva.txt. The ONNX bytes are checked against SHA-256 both by the offline installer and when loaded for inference.
