## Pinned scanner releases

Keep the exact V49 directory live. Check retention.json and VERSIONS.md before cleanup or restoration. Restore a missing pin from the recorded snapshot at its original path. Never replace its files with a rebuild.

# Restoring a retired scanner preview

The Product Owner approved a rolling three-preview live retention policy on 2026-12-11. All v1–v11 snapshots are preserved by archive branch `archive/scanner-native-v1-v11`, pinned at commit `f5acd595432341c336dcd5505256ce0fb55edb36`. See VERSIONS.md for immutable snapshot tree IDs and source commits.

To restore an older numbered release, first confirm Product Owner authorization and the exact version. Verify the archive branch and the recorded tree ID. Restore the exact tree at its original path; do not rebuild it from source or change any bytes. For example, in a clean local clone:

```sh
git fetch origin gh-pages archive/scanner-native-v1-v11
git switch -c restore-scanner-preview origin/gh-pages
git restore --source=f5acd595432341c336dcd5505256ce0fb55edb36 --staged --worktree -- scanner-native-preview/v1
git write-tree
git rev-parse :scanner-native-preview/v1
```

The tree ID must match the ledger. If Git does not resolve the index directory with the final command, use `git rev-parse "$(git write-tree):scanner-native-preview/v1"`. Update the ledger to record the restored live preview and approved retention exception, or archive and retire another unpinned numbered preview to retain the three-version budget. Preserve all other unrelated paths and the latest pointer. Commit and push fast-forward only; verify the GitHub Pages deployment succeeds before distributing its URL. For connector-based restoration, use GitHub's create-tree API with the recorded immutable tree SHA, then create a child commit and update gh-pages with an expected-head lease. Never force-push or overwrite any existing numbered preview.

For subsequent releases, use a verified archive branch before pruning the oldest unpinned live version, and retain the original ledger entries. No confidential assessments or diagnostic files belong in the archive.
