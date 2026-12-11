# Immutable scanner development previews

Each numbered directory is a complete, immutable scanner application snapshot. Never update an existing numbered directory. Allocate the next unused integer for every subsequent preview; atomically update latest/index.html and this ledger on gh-pages. The unnumbered scanner-native-preview entry remains a legacy preview, not the release pointer.

| Version | Build | Development source | Snapshot tree |
| --- | --- | --- | --- |
| v1 | 78330344 | ac1e21785ba65afe47b9060044f589ed50c4349d | 9f979e90770256d4cfb7bbbc75a69ffa7d95f4b6 |
| v2 | 6c6a2ea3 | a5b965e2a1ebf85da082598fda6b252d148ef9d2 | c2d0382c793af0bd065148cba7797eb4baae2bd8 |
| v3 | 97cfe772 | 009ed67b58511539d73a92d52983b2193e557084 | 965ab0b7f59f4e0b7ad5a86c23d37ae987280caf |
| v4 | 0cc25c7a | 9cf039a0edc955f9c72e6b31be81fef7a4936d97 | cb01c38074fadd2878bdfd5cf30c9334076a6b68 |
| v5 | 66ed5771 | 607bb9b5190ebf36d4763b5196ad4747398ecf2f | dcf00c5c088951b38abca14da0513ec86c4a7ee9 |
| v6 | 62393571 | f1d0c2f487f359c94f4e33bb23108e5a6795bdaa | d24a4629d30e779aa358dd1b806fbd9c1136880b |
| v7 | ec6eed2c | 6e89e7d4d033a04c61828aa5f121474943974297 | e5f0d51c1e9f503d75394b758f47c8fc0367e044 |
| v8 | d7800a9d | 643433254ba481af9bad3b74f7f8a0988c93a073 | 83fea84be65926eab2e4ecddc92ce21b587825a1 |
| v9 | 89ef6bbc | 71ab5b367f897f1f28356505d313600260d6f442 | 2b6532b718609a0bf27421ecaa1e77aa1f8d7b2d |
| v10 | 0c1e1de6 | f5c47fb7815e9886ef699338cf1295fbc2da7a10 | 82c57c76964c27b43d9b33f9ab404f182b829253 |
| v11 | 4a2715b6 | 78af423c2b0d3e39072df8a952958c9958230127 | cde888ec993107918b019ba249cb0ffe56b268f0 |

The snapshot includes the application, model assets, fixtures, worker modules, web manifest, service worker and complete checksum manifest. Future releases must copy only the packaged application tree (not the parent tree containing earlier numbered releases), verify manifest paths and hashes, verify the new directory and latest pointer, and preserve all earlier numbered trees. Use an expected-head lease to publish. Do not include confidential assessment inputs or diagnostics. The latest entry is a simple online navigation page, not a second installation; bookmark or install the numbered release for offline use. All versions share a web origin: storage isolation depends on application-level key namespacing, not URL paths alone.
