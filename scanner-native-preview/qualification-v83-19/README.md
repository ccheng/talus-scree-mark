# V83.19 isolated registration and handwriting geometry diagnostic

Read-only opt-in development preview. Source dependency pin: existing gh-pages
3da352c8ad2c63d3883917e59a0d35f5db3c4053, V83.18a.2 frozen OMR
598b4fc885f7acadebd696141800fcd5080f16a0. Uses the existing template
registration code (only additional coordinate observation; no decision change),
existing direct handwriting acquisition and V67 frame recovery. No OCR model
initialization, grade calculation, saved assessment mutation, automatic fusion
or new recognition algorithm. Frame-bank state is scoped to a single saved
version/page-position group and records only admitted direct four-box acquisitions.
Shadow recoveries never modify registration, frame sampling or recognition output.

Run against saved local assessment on the same origin. Read-only IndexedDB.
Counts JSON includes no individual positions, marks, identifiers or crop images.
The separate private geometry JSON includes page ordinal, template/landmark
geometry and cropped assessment images for failures. Download only for private
engineering review; NEVER commit, publish or attach to a public issue. No upload
endpoint. Original source PDFs and profile remain on device.

Red circles: reference positions; blue circles: detected/registered landmarks;
green rectangles: recovered frame candidates. Only an independently supported
pose has held-out fit residuals; a held page with no pose is not a zero-residual
fit. A frame recovery candidate is not an automatically recognized response.
A complete geometry replay on the original device is still required for physical
qualification. Initial connectivity required to load diagnostic modules; this
preview has no service worker and is not certified for airplane-mode use.
