# V83.19 isolated rotation qualification

Read-only opt-in development preview. Base diagnostic commit f1f6799dcf69a9f54dc5ea4ab540f6f8e4138100; frozen OMR 598b4fc885f7acadebd696141800fcd5080f16a0. Existing direct and translation paths run first, unchanged. Only if both fail, bounded rotation initialization (fixed .005 rad increments within .025 rad) delegates to V71 recovery and its original geometric/correspondence gates; composed affine is checked again in original coordinates. Competing qualified poses held. Existing print, surplus, local and per-block checks remain unchanged. Existing OMR read evidence only for newly rotation-registered pages, not graded or stored. No handwriting OCR or automatic fusion. Existing V67 frame detector and scoped shadow recovery remain unchanged.

Run against saved local assessment; read-only IndexedDB. No answer keys, grades or source documents sent to a server. Counts contain no individual marks, coordinates or images. Private diagnostic JSON contains page ordinals, geometry, failure crops, and frozen NRs from rotation-registered pages. Download solely for private engineering review; never publish or commit it.

Original crop and geometry overlay visible locally. Red = reference, blue = detected/registered geometry, green = recovered handwriting-frame candidate. A qualified pose reports held-out residuals; no pose does not mean zero residual. Shadow frame recovery does not imply handwriting recognition qualification.

Initial connectivity required to load existing diagnostic modules; no new service worker or promise of offline qualification. No production changes. Full-device physical qualification must confirm registration and original print/layout gates before any later production integration.
