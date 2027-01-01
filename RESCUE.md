# Rescue: it worked before, now it doesn't

For the owner (part 1) and for the AI assistant (part 2). Say **"rescue"** to start.

**Version to come back to:** v3.12.0 (`8951865`), ✅ known good, confirmed on the live site on 30 December 2026. If [`CHANGELOG.md`](./CHANGELOG.md) has a newer `✅`, use that one.

## 1. Get a working button back (two minutes, no code)

1. In Tampermonkey or Violentmonkey, switch off automatic updates for "Assistant DRH". Otherwise the broken version comes back by itself.
2. Open [the script as it was in v3.12.0](https://github.com/achma-learning/drh.sante---userscript/raw/v3.12.0/drh-concours-stats.user.js) and accept the install. The extension may warn that it is older: that is expected.
3. Reload the DRH site and try the same thing again.

What you see tells where the fault is:

| With v3.12.0 | What it means | Next |
|---|---|---|
| It works | A change in our script broke it | Part 2, from step 1 |
| It fails the same way | The DRH site changed, or this browser did. No commit of ours is guilty, so searching the history would find nothing | Guide tab, "Copier le diagnostic", and send it with the saved page |

Switch updates on again once a repaired version is out.

## 2. Find the change that broke it (AI assistant)

1. **Stop editing.** `git status`. If something is not committed: `git stash push -u -m "rescue-<date>"`, and tell the owner the name of the stash.
2. **Write the symptom in one line,** with the exact error text.
3. **Find a check that tells good from bad.** Write it as a small script **outside the repository**, so that it stays the same at every step. It exits with 0 when good and 1 when bad. The tests alone are often not enough: each commit carries its own tests, and a bug that reached `main` usually passed them.
4. **Search the history.** Try the check on both ends first: it must pass on the good commit and fail on `main`.
   ```bash
   git fetch origin main --tags
   git bisect start --first-parent origin/main v3.12.0
   git bisect run node /tmp/check.js
   git bisect reset
   ```
   `--first-parent` tests one commit per merged pull request. If only the live site shows the fault, no cloud machine can test it: use `git bisect good` / `git bisect bad` by hand, and give the owner the raw link of each commit to install.
5. **Report** the first bad commit, its CHANGELOG entry, `git show --stat <sha>` and the likely cause in three lines at most.
6. **Offer two ways and wait for the owner's choice:**
   - **Undo:** `git revert <sha>` (`git revert -m 1 <sha>` for a merge). Quick, and it also removes the good part of that change.
   - **Repair:** a new commit that fixes the cause and keeps the rest.
7. **Either way, `@version` and `VERSION` must go UP** (broken 3.13.0 → repaired 3.13.1). A revert puts the old number back: browsers only update to a higher number, so nobody would receive the repair.
8. **Log it** in `CHANGELOG.md`: under `### Broken`, the symptom, the exact error and "introduced in `sha`"; under `### Fixed`, the repair. If there was a stash, remind the owner: `git stash list`, then `git stash pop`.

**Never:** `git reset --hard` or a forced push on a shared branch, a deleted or moved tag, or `--baisse-verifiee` to make the data fit.
