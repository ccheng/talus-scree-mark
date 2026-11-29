# Release management — Talus Scree Mark
Adopted 2026-11-28 under Product Owner authorization for architecture consolidation.

## Canonical channels
| Source | URL (relative to project root) | Policy |
|---|---|---|
| develop | dev/?classroom=1 | latest integrated development, mock data only; known defects disclosed |
| beta | beta/ | independently verified candidate; initially points to accepted main, not unverified latest |
| main | ./ | accepted production; Product Owner authorizes merges and promotions |
| gh-pages | publishing only | deterministic built app trees from the above refs; not a source lineage |

The first develop app is exactly the semantic NR implementation at 6b8fa2fb2aca343c3d79dae5881a847dbb487b05, release 6f6b88c26d87b7d45fbf36cd; independent full regression, browser and iPhone checks outstanding. Beta and production initially use 896cabc04ecb2a468a0a76d0b69a117afc73d855, release 17240ea326d6d2fe470c5270. Establishing the channels is not acceptance. Query classroom=1 selects current classroom mode; cpas=preview selects research mode where supported. Do not create another public preview for each increment. Use temporary feature branches from develop and isolated research branches; use a PR targeting develop for integration, a PR/explicit promotion to beta after independent verification, then PO-approved promotion to main. Pin exact source SHA and generated release ID in the release directory; regenerate app metadata via npm run build and verify npm run check:release. Do not hand-edit the app on gh-pages. Do not rewrite or force-push shared refs. Protect branches/rules through repository administration when available. The PO retains acceptance authority; LSDE retains primary technical delivery; PSA has no supervisory authority.

## Legacy recovery
All pre-consolidation branch heads and deployment release IDs are preserved in release-archive.json. Existing eight non-production app paths are frozen, not active release channels, and retained at original paths because pending captures and active sessions are scoped by URL. Profiles can be shared by origin in some releases; never assume all state is isolated or compatible. Finish or discard pending captures on their original path, export a JSON backup from the old build, verify restoration/compatibility at the target, then retire old app paths. Do not clear site data, silently copy records, or redirect legacy app entrypoints before verified recovery. Legacy landing pages may link to the canonical release directory. Keep frozen research branches until immutable tags or other durable archival refs can be created and checked; do not delete unmerged work. Connector lacks branch delete/tag/protection actions. Catalog records exact refs for later cleanup, not a claim that those refs have been removed.

## Release gates
Development publication may precede full acceptance with clear warnings and mock sheets only. Beta requires independent functional/regression evidence, appropriate offline and storage tests, and explicitly disclosed remaining physical-device limits. Production promotion requires PO acceptance and verified storage compatibility. A failed release leaves beta/main unchanged. Preserve rollback refs and never overwrite a historical snapshot to disguise failure. Use one release manifest and one directory of canonical URLs. Historical app access is for recovery, not routine testing.
