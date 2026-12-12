# v29 — NR handwriting shadow qualification preview

Base v28: 65e6e335. Implementation: 4fe4e871ad1f9b73612bfb02512f28251bf6ab9a.

The existing local handwritten digit, decimal and blank classifier is enabled only on final registered student PDF pages. It must agree across two poses. Uncertain readings abstain. The comparison is against the final operational bubble response; handwriting cannot change scores, accepted answers or review status. The key and pre-key witness paths are unchanged. The detailed local recognition CSV includes handwriting response, relation, symbol and confidence; diagnostic JSON has aggregate counts only. Keep the detailed CSV confidential.

All four committed targeted tests passed using an extracted-source JavaScript harness (actual source and test bodies with imports/exports removed; no browser or full module graph). All six changed modules passed source syntax checks in the same harness. No physical recognition accuracy, browser integration, or full regression suite has been qualified. No assessment material was used or committed.

Packaging: v28 deployed and packaged trees were identical. The 252-entry checksum manifest retains 244 unchanged asset identities; six changed JS and two HTML hashes are recomputed. Existing release document retained. Offline runtime still needs a device smoke test.

No production grading authorization.
