# Immutable scanner development previews

Each numbered directory is a complete, immutable scanner application snapshot. Never update or reuse a numbered release. Allocate the next unused integer for every subsequent preview; atomically update latest/index.html and this ledger on gh-pages. Use latest/ for the newest preview. The original unnumbered application has been retired.

## Live retention policy (Product Owner approved 2026-12-14)

**Pinned release [V49](./v49/) · build 390fbe7d**. Keep the entire original directory live at this URL until the Product Owner explicitly unpins it. Exclude every pin in `retention.json` from cleanup. Verify the V49 Git tree remains `0a874c0f02f79c267cbd566e68092f7173b13c10`. Its recovery branch is `pinned/scanner-native-v49`. Keep that branch unchanged.

Keep at most seven numbered previews live, including pins. Fill remaining slots with the newest unpinned releases. V53 is pinned as the pre-programme comparison baseline (build f6f67245, tree 71cbf3dcc73d60d968495cc2e67494f74afbcfe9). V60 is pinned as the recurring-bubble baseline (build f2ab44c4, recovery branch pinned/scanner-native-v60). V62 is pinned as the dual-version geometry baseline (pinned/scanner-native-v62). V63 is pinned as the physical bubble recognition baseline (pinned/scanner-native-v63). V72 and V73 share the two unpinned slots for handwriting comparison. V70 is research only. Restore the six-preview limit after the comparison. V55 and V56 are development packages only. The latest link continues to advance. Before publishing, run `node scanner-native-preview/verify-retention.mjs "$(git write-tree)"` from the repository root against the staged tree or check equivalent tree IDs through the GitHub API.

Before retiring any older directory, create and verify a dedicated archive branch pointing at the last gh-pages commit containing that exact snapshot; keep the commit and snapshot tree SHA in this ledger. Do not rewrite or delete archive branches. Retirement removes only the public deployment copy, not Git history or reproducibility. Archived paths may no longer resolve on Pages. Never publish the archive branch to Pages.

Current live previews: v49, v53, v60, v62, v63, v72, v73. V71 archived on archive/scanner-native-v71 at 29e8204d827e1d64e22402caaa0e479867bcbc5c (tree f3ae627584d6f8e4805fe92a8af094cf1b700b4c). V69 archived on archive/scanner-native-v69 at 9a4ce77e7a70e4befef23b640504fead7eabad3c (tree be6e07ae90778704294a8d709b0f146cf0090974). V68 archived on archive/scanner-native-v68 at ea78101e0e773083c19a30c81561c9313668a30c (tree aacf834405c75b4150f8dd7be9147dc274f2e539). V67 archived on archive/scanner-native-v67 at c5682b74cbbd27f33e3266aca2bcf9433f5aa2a4 (tree 4157273af49dd2ed08c8d9435da62d2d7058fa6a). V66 archived on archive/scanner-native-v66 at 645a006f5e830e7fb2e52acc08248c05978acab1 (tree d721023b8ca8aede839385734586a7d693b94a35). V65 archived on archive/scanner-native-v65 at 34df928d4e8094601c72b228220220d148d0b743 (tree 496c6bafedffa2a8fb1216784f2e47d96964dbaa). V64 archived on archive/scanner-native-v64 at c4b36e573a46255e69c1ed414e6311e9de0000a2 (tree d39ea15e76575953f4cef5b2f489a2cab2c0bd09). V61 archived on archive/scanner-native-v61 at cd324906a2beb39ff0bbeea801598f90b580b0b8 (tree 95d8d386237609b0a1193f8ddc93547c704d87d5). V59 archived on archive/scanner-native-v59 at 024ed1d589784ebf77d3bd050491f346c8fbdfe0 (tree c0391bc0a361bd6dbfd1401e477b686347e282d0). V58 archived on archive/scanner-native-v58 at 1d8f501e7af729ec4d5ad51229f5491430b91aa2 (tree 8798543fccdfe5d119e9eb78033fa7f0a3d99d8d). V57 archived on archive/scanner-native-v57 at bf4a4fecc2638598ea66c0f2ffac081dcb80a92e (tree 6c8421b57320b6e8fbed538e67fe2027338d84d0). V54 archived on archive/scanner-native-v54 at 4fe136b2fc9731d2be77c8250de02d667f3f1fa1 (tree a59a80af4becba862b326fe7f1e1b314151552f3). V52 archived on archive/scanner-native-v52 at 3904ad7c37ddc3dc914398a653fda6b36d97e898 (tree 429743f02ca840d37491c78ef1c1404545559e91). V51 archived on archive/scanner-native-v51 at 6db3aa0eeb7990aa1dc990d104a4624471bcb9a7. V50 archived on archive/scanner-native-v50 at b71d21efbe8c43cc5c87ea20a61f6868fb24adc7. Archived previews: v1–v8, preserved at archive/scanner-native-v1-v11 (commit f5acd595432341c336dcd5505256ce0fb55edb36); v9 preserved at archive/scanner-native-v9-v11 (commit c0b467c9e89a2541d81baf88bff2b9c19d722ed2). Both archive branches contain their original numbered snapshots unchanged. v10 is preserved at archive/scanner-native-v10-v12 (commit 7f6a5ce4fa65209e3f154f801d42ba5e57341719). v11 is preserved at archive/scanner-native-v11-v13 (commit 6b2d7a0fc2ec6a994e9f10f9fadabd24464dd478). Defective v14 is archived at archive/scanner-native-v12-v14 (commit 4c155091a2e4923797556c5d2bc6589b7accb3b0); use v14.1 instead. v12 is preserved at archive/scanner-native-v12-v14.1 (commit 4a40dd9367cb6f829e5164b52554e7de7a9c11fe). v13 is preserved at archive/scanner-native-v13-v15 (commit 6c59f060b90ebe37bbfcba7fa50b18b75f3ba8d7). v14.1 is preserved at archive/scanner-native-v14.1-v16 (commit 1a519aa151d103f8d0382f89765924899afea981). v15 is preserved at archive/scanner-native-v15-v17 (commit cb84a4994eeaef429815ca0ce0ed3f07c633ce14). v16 is preserved at archive/scanner-native-v16-v18 (commit bd76bbea1442da5bda3020d29c4f6123c3f3f42a). v17 is preserved at archive/scanner-native-v17-v19 (commit 285f9f32dae6fb20976908de2b7bb71325442447). v18 is preserved at archive/scanner-native-v18-v20 (commit 2ca874b3b33d4a2867a3fb9a1fce6df09d985d7c). v19 is preserved at archive/scanner-native-v19-v21 (commit a5d6f53a95bd707bdd9b530836ba66df3b3178dc). v20 is preserved at archive/scanner-native-v20-v22 (commit c51ee537be9ea48dab11b77254389e80c6bbebfb). v21 is preserved at archive/scanner-native-v21-v23 (commit 52c3e2fb81b130d32124c2db20c466d983d7c3ae). v22 is preserved at archive/scanner-native-v22-v24 (commit c335db52bb52a377b7abbc1372977daab1cb966d). v23 is preserved at archive/scanner-native-v23-v25 (commit 8e31d5339ee30a77577bcd636a0a584427982a52). v24 is preserved at archive/scanner-native-v24-v26 (commit 1a2adfc43752ae67ae951867f169be0be81560d3). v25 is preserved at archive/scanner-native-v25-v27 (commit 814b77225684ed2c7b9d6c422af9b7ab17909b5e). v26 is preserved at archive/scanner-native-v26-v28 (commit 914c21c52cd7aa98e82eb0af3ffaa5d5492ac5cb). v27 is preserved at archive/scanner-native-v27-v29 (commit a6e49e34890cb82e1ccf12aab904b7fc1043c31d). v28 is preserved at archive/scanner-native-v28-v30 (commit d8d4db76d8eeba7585623a341f36fd6dcfa36caa). v29 is preserved at archive/scanner-native-v29-v31 (commit db2fa861eefadeeb10cfd3d434f4ce5718ccd38e). v30 is preserved at archive/scanner-native-v30-v32 (commit 025c25446dde5adc15fbb249d815a81eb67245d3). v31 is preserved at archive/scanner-native-v31-v33 (commit a513db776d407bb61c0a054f071947962bd60e75). v32 is preserved at archive/scanner-native-v32-v34 (commit f21d403d3b64598e41ba62a0cb9ef2aeadc110b2). v33 is preserved at archive/scanner-native-v33-v35 (commit a7ce48708fd8b9c2c6904a4d6b63098470261d53). v34 is preserved at archive/scanner-native-v34-v36 (commit 55c4cfea9376016ca836dd05408bbd4f55256636). v35 is preserved at archive/scanner-native-v35-v37 (commit 6821b75e5904ca4f709e49b3b858dd46cf6df5fd). v36 is preserved at archive/scanner-native-v36-v38 (commit 720e51d3878a6b708228ff31f7e18674a3e5c105).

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
| v12 | 30075a50 | 08a801e734f4d331b3de416ecab407d43b35e4e4 | 3eb793d6636ca8308f09b72d7ef1a182fa04d844 |
| v13 | c25fa681 | b39862efbd06f678e5ed24576eff35a31585e0c3 | c06b4114912e3d8c77e15fc3f71fb752cb081806 |
| v14 | 032d9f33 | 99a258dbbc6206b87bad5daae1953a52efa90c58 | 0490e99d0d222997931c0f5b42d5eda8d95dd00c |
| v14.1 | 24110253 | 87e1de2c04387e9a05b71f364fce6f1efc49bd0a | 574e661dd5ed1aa86e28e803385f4e2c36dcb701 |
| v15 | c3c3dc79 | c179ac8c7d2a01ff5b2a16822f5ede8cb7676fb3 | d1714447114dcfc31320e8f74db1af392012ba4a |
| v16 | 318f047d | 659f77cbecbb339bb28b801aae4b491a9b467c0d | 167fbbc85f27dc60a8eca89003f03eba070508bd |
| v17 | dbd8fbf0 | 12238054430d5f76ad879d7da279276e7d8c70d1 | 7858f1978c0dc21ced8692874618a904e050e307 |
| v18 | 90b3109d | 1144926ca96a60916184b4fe467484fe87da7baa | 9f56ee31c4c27d0bde22f413673726c9abae256f |
| v19 | bd680f35 | 9cd86401697bb636290db5a60a745ed7432c2732 | 45cc2667f5d7d566a7aa1d88093d002d705a04cb |
| v20 | 29b28fa9 | 9fba1e174603b957a8be99dc17f41384f7debf9e | b024aa745dd4d0cf8bea43212c048a070c2baf65 |
| v21 | b37d56f4 | e8ff9ab2b0ac74e2e03aa7761b00e4752a899184 | 7e343235a632a42a2aa73edbc4b589ce45344487 |
| v22 | cc57e576 | e55357d84280006c64107ccf09a9bc753e8ed237 | 8ac0f4e411c4a4d3750830a3b078d05641a156d6 |
| v23 | a75ef1d4 | 54499567edb635e56b441cf88a6c2461815e72fb | da97bc1112fa2bb768d4e69ecdb356b80b19b207 |
| v24 | 3afb9af3 | 9eaa75f2e21ab09e2f66aa1e9f234ee77f34a65c | 867c54e38b29e49e95f95451db64bf260a0576a4 |
| v25 | d1de2c6c | a1222931cdf0c525b52ec26c260af21e10cb158a | dab209d957e88c0a75629ee1edeba7865faa1a5a |
| v26 | 553b7098 | 58a8d398187772973b1686b1e9bc7786af915010 | f68ef09e3cfa3abb57cd2f4ec887c76e5f7f06a4 |
| v27 | 201ff1cc | 328d9d8f45c4344ca35055b22d2eae6174b371b0 | 36febdacdeb913602866a48690e5160ad5763a5d |
| v28 | 65e6e335 | 0bbf29831de940f6f6e9b284c0624bf5112cdacc | 733fd45df4c2a27a9eae15037cf8fffa45370a80 |
| v29 | 4fe4e871 | 0f8c05a3c3a07a95fda926bbbbcf7e93a90ef80b | f550cb05e6e5a08c337a32239e2b5a256447f863 |
| v30 | 2bb7caa0 | daf753fac235cdc56051ab519b58335f46032f0e | 41278704d910e8e168e4db44b1a3ff9b808203fc |
| v31 | 1c2cee29 | 2f5e9c821bdb118d82461940fd09d3d1eee0ffe2 | e7d3dd09c4df2744c6082d9711202d757c36a3ae |
| v32 | 6fed419e | 7bff13035bd8fbf6fd30eb12fce976fb1d3b16cd | 88254c87f676a73e2be75f4d723bfc906f84a9b1 |
| v33 | bb4db52d | 76691703d479fbe2bddbd91fd5f2c6fee7f4fafe | efc6e158a2562a271d463db52c0b95e392ab5720 |
| v34 | 8fce9927 | 96d4e6a2a1fb1402b6941967b72e3764ff7b31f3 | 54d42bf7fa13c4becfd98c83c4a0b9645cc7cc48 |
| v35 | d1fe78a2 | f49345f85ba0908c89628f388c42072b8f1cb057 | 8ee647d96b4304e1efce3345a83868f82edae3b8 |
| v36 | fb999811 | 427cb244b7d3999faa6af787e4e33aec359d5797 | 1d9c0e8e84ee87d227792f04586f18eb585a95f2 |
| v37 | 85072cda | 7760bc89ffaab02e26be7958786db52eab884055 | 3bd3c04d5d7e5113323d8602275622cb6811faf5 |
| v38 | 6e3107a6 | b6e65949cb5051410edcca0179257a77a0859534 | f480be5401108a137a929c968cbb43c9c510c61c |
| v39 | 7344938e | 3a086754dddfbba288bfe49eb08a17d78b911041 | e4189edc3acaca47e234ba65c300d8935652f1de |
| v40 | 28828a54 | c1c4815121dcd95534f93f91a9e6e158a910d275 | 919130a7a733a75102def86c83a866d73b06a18a |
| v41 | a67366e8 | eb7187087336340c6d993d8e6eccb4477ee7c428 | 2cbd54dd2c040b221307f729b1b79e3239158553 |
| v42 | 10d05682 | 617a25354856d41bdd6d6de9487fe3191aa41d50 | 2fe502e785c8bb8aedcaeb61dbd6f88e47c64451 |
| v43 | eaf985c4 | 8daf3411aee6c980719e87874ab62dadf5bdc181 | 09d4b56e6c69249265804ffb0cb740faafd82f88 |
| v44 | ec4c6e36 | cab7aa5f0b397fbd98e37955457eb93bc0873618 | 40d9730196400c200e4328703c8d78469f154161 |
| v45 | a2650da2 | b93a673778ba36ea726c61aae8ece681b7a34599 | d643c325662fae25c67337a546fdbfc59b4ed3ce |
| v46 | 34378232 | 58bd28200c59ef7e5e8e477470870681e73ba662 | fba18f8ad4f7d200c82411977083391831000628 |
| v47 | c938eb97 | ef1e0b23eb469d871a29742da78af7cf0bf81e5d | 9961964161b4141262106cad7db1b9554dcfb54e |
| v48 | 32223fd7 | ca8e7726d1c6ba228bee69a3daec1bfe528f5c1c | f924bd964641339ab9f97099fb66134a1c9914d7 |
| v49 | 390fbe7d | d60406783390c6d82429ff7006a908a6aaa7e306 | 0a874c0f02f79c267cbd566e68092f7173b13c10 |
| v50 | 31e7b992 | f6a2b9c11c9c43fa3af27eb089fcda91303cfcf5 | d0393d2fb71745451c263d3a33fdaa6774156f22 |
| v51 | 2cfcfa7f | 474b51738c19179d7279b85304b7fa3cabed634f | 0f3cf83e97954e624438d766b93690841283ee74 |
| v52 | 9eec0270 | 99779262bd3b3af28051f684eb0c7c644a0016da | 429743f02ca840d37491c78ef1c1404545559e91 |
| v53 | f6f67245 | a66ba5bf62b0dc528dc84e0d57fd3ca19aee60b0 | 71cbf3dcc73d60d968495cc2e67494f74afbcfe9 |
| v54 | ecb461bc | 57f7bb0ccbe42f3957eb1897fac8f2a091b8af3f | a59a80af4becba862b326fe7f1e1b314151552f3 |
| v57 | ff99f443 | fdcfcf251a1e7bfde1a7b097106095193be3b528 | 6c8421b57320b6e8fbed538e67fe2027338d84d0 |
| v58 | a1be9cce | 5fdd43ad779b3f1364334e45cfbd49cd237a5b2b | 8798543fccdfe5d119e9eb78033fa7f0a3d99d8d |
| v59 | feeeda69 | c8a3acd94be7a2f9007342535b3877ab4da18a35 | c0391bc0a361bd6dbfd1401e477b686347e282d0 |
| v60 | f2ab44c4 | 493a00e315522ef4a79d2ace15a94ddf75469c8c | 150bdb1834ecb4c6f78d25aeca1b7807862a6802 |
| v61 | 90124f0f | 095c0b6a3be3b9b3ec6c0183693b1bdf955d19e7 | 95d8d386237609b0a1193f8ddc93547c704d87d5 |
| v62 | 109e8e79 | 7211a58ec71a2ddf7415283b7366463f36758877 | 0d073ece50e0e3674f797fcbe9fc7061a6dce82f |
| v63 | 9e3ea9bd | 974bc00ae1ee4330e092d40b60c06b179d01c9cf | 931d677d213ff71485b4e65ea1f93730c0390cd2 |
| v64 | e86e09e5 | 0f99b201bcb2940cc52d8ba1c3b3cbc90b9810ce | d39ea15e76575953f4cef5b2f489a2cab2c0bd09 |
| v65 | e6158f5a | 0c04d3a91d2c58ea338c3b573cedc4e575f1b3bd | 496c6bafedffa2a8fb1216784f2e47d96964dbaa |
| v66 | e47839d4 | 57e26febc0f8e8756dfd265634b84843d8654e19 | d721023b8ca8aede839385734586a7d693b94a35 |
| v67 | ed9f9f0f | 799114c6d63aee4a095c1deeec007243fb07036c | 4157273af49dd2ed08c8d9435da62d2d7058fa6a |
| v68 | 77f79874 | 7edaecf43af83b54fb7785dc9060e2ca54a9deab | aacf834405c75b4150f8dd7be9147dc274f2e539 |
| v69 | 3aff0f39 | f24fc7c6d302b23ee4c81dff69899a84d20375f7 | be6e07ae90778704294a8d709b0f146cf0090974 |
| v71 | 0e1bbc98 | 0a7b87588a3c6f2b77b6903219befc047afbb7bd | f3ae627584d6f8e4805fe92a8af094cf1b700b4c |
| v72 | 6374bd1d | 7148e2417099eff09b8767b9e8104faca2da1323 | 51ab1b54d9a7def10c6ab2e52092c5e40e85318d |
| v73 | cd7bd716 | f0b187d21b5373ada52daa9d6ddb21a5214ae748 | 2c6df04b62c9500c914aed555a5230cd9a98bf52 |

v37 is preserved at archive/scanner-native-v37-v39 (commit 8636a6d27d6a2d62f14cb5d0d935602055adb735).

v38 is preserved at archive/scanner-native-v38-v40 (commit 41b489ae13a15be479c9374019c8ae5fb23d402e).

v39 is preserved at archive/scanner-native-v39-v41 (commit a9ccd1d4029a860e4ac5f7ab8a33a2194e4abee0).

v40 is preserved at archive/scanner-native-v40-v42 (commit 98b2acb65965bbbb2d6adc22f54d88e10e36b20c).

v41 is preserved at archive/scanner-native-v41-v43 (commit c118505b8d844dc7f9705a94324dc69d97bdd5d4).

v42 is preserved at archive/scanner-native-v42-v44 (commit 568ba03eb12c750a7a884c4f4dfadd79103c9f05).

v43 is preserved at archive/scanner-native-v43-v45 (commit e49c5bbd190429850045ba76eeb254f31c5389f5).

v44 is preserved at archive/scanner-native-v44-v46 (commit 46a67a71aabc51afdfe38100504c2b3fadb5c69d).

v45 is preserved at archive/scanner-native-v45-v47 (commit db61d9facc4d0933c537998345a58f125769125c).

v46 is preserved at archive/scanner-native-v46-v48 (commit 75b044bd211d2a82e1c37216f536488ac4ecf06f).

V47, V48, the unnumbered scanner and the remaining historical preview paths were retired on 2026-12-14. The verified branch archive/legacy-previews-through-v48 preserves the entire previous Pages tree at f62cab1121f0024706c2a547e7bb178c85ff9a6e.

v22 has a known worker revision mismatch; use corrective v23 instead. v23 preserves the v22 recognition revision and algorithms.

The snapshot includes the application, model assets, fixtures, worker modules, web manifest, service worker and complete checksum manifest. Future releases must copy only the packaged application tree (not the parent tree containing earlier numbered releases), verify manifest paths and hashes, verify the new directory and latest pointer, and preserve all earlier numbered trees in Git, following the live retention policy above. Use an expected-head lease to publish. Do not include confidential assessment inputs or diagnostics. The latest entry is a simple online navigation page, not a second installation; bookmark or install the numbered release for offline use. All versions share a web origin: storage isolation depends on application-level key namespacing, not URL paths alone.
