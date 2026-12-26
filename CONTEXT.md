# DRH Santé Assistant — AI Context File
_Last synced: 2026-12-26 @ 50616dc_

## 1. What This Is (Plain English)
- **In one sentence:** a button added to the HR website of Morocco's Ministry of Health that tells a doctor, pharmacist, nurse or technician which contests and exams are still open for them, and how many posts usually come up each year. The same repo keeps an archive of what the site published, with a search page.
- **Why it exists:** the official site (`drh.sante.gov.ma`) dates from 2013. Announcements are spread over about 70 pages, never say when applications close, and give no overview. Old pages disappear and many document links are already broken.
- **Who uses it:** the author first, and any Moroccan health professional who installs it. The repo is public. People may make career decisions from these numbers, so a wrong number is worse than a missing one.
- **Vibe:** a careful personal tool. One script file, no build step, but the statistics are taken seriously and tested on real pages.

## 2. How To Run It
- **Use it:** install Tampermonkey or Violentmonkey, open `drh-concours-stats.user.js` in raw view, accept the install, then go to any page of `drh.sante.gov.ma` and click "Assistant DRH" at the bottom right.
- **Setup once (only to run the tests):** Node 22 and Playwright 1.63 with Chromium. There is no `package.json`: `require('playwright')` must resolve globally or from a local, uncommitted `node_modules`.
- **Run dev (offline demo):**
  ```bash
  sh demo/build.sh && python3 -m http.server -d demo/dist 8765
  ```
  Then open http://127.0.0.1:8765.
- **Run the tests:** `node --test test/*.test.js` (80 tests, about 15 seconds).
- **Build / deploy:** none. The `.user.js` file is the product. Userscript managers update from the raw file on `main` (`@updateURL`), and only when `@version` goes up.
- **Search page:** `index.html`, served as is by GitHub Pages once the owner enables it. Locally: `python3 -m http.server 8766`, because it loads the CSV files.
- **Archive:** `node tools/snapshot.js` and `node tools/backup.js`; steps in `docs/README.md`. Downloads only work from a Moroccan connection.
- **Required env vars:** none. No keys, no accounts.

## 3. Tech Stack
- **Language + runtime:** plain JavaScript in the browser. Node 22 for the tests only.
- **Framework / key libraries:** none in the script, on purpose. Playwright 1.63 in the tests.
- **What kind of project:** a userscript (`@grant none`, `@match *://drh.sante.gov.ma/*`).
- **External services:** it reads public pages of `drh.sante.gov.ma`, from that same site. Nothing is ever sent anywhere else. Other official sites are only linked.
- **CI:** none.

## 4. Code Map (The Important Files Only)
Open `drh-concours-stats.user.js` first. It has two halves:
- **`Core`** (top, starts at line 19): reads tables and computes numbers. No interface code. Exported for Node at the last lines of the file.
  - `PROFILES`: the 5 sections of the site (concours, eap, mutation, avancement, responsabilite), their pages and limits. **Start here to add a page.**
  - `parseDoc`: turns one HTML page into rows. `COLS` recognises the column titles.
  - `corpsButtons` / `historyCorps`: which staff group (Médical, Paramédical, Administratif) a page is about, from the site's own buttons.
  - `shortTables` + `fullYears` + `yearsFor`: which years are complete enough to be averaged.
  - `statusOf`: open, probably open, to check, closed.
  - `forRole`, `inRegions`: is this row for this profession, for these regions?
- **`TEXTS`, `ROLES`, `SITE_MAP`, `SITES`**: every label, profession and link.
- **`startApp`** (rest of the file): the panel.
  - `scan`: the "En ce moment" reading, 17 pages. `readLater`: history pages for the report. `readAll`: a whole section.
  - `loadRows`: one page, plus its next screens when the site cuts a list. `readSure` wraps it with the last good copy of each page.
  - `mineOnly`, `inPlace`: the profession and region settings applied to notices and to the report.
- `test/fixtures/`: real pages saved on 2026-12-26, signed out. The reference for "does it read the site correctly".
- `test/assistant.test.js`, `test/real.test.js`: run on those real pages. The other test files use invented pages, marked FICTIF.
- `docs/`: the archive. `data/*.csv` (all days merged), `snapshots/<date>/` (one day, never edited), then `<family>/<staff group>/<year>/<announcement>/` for copied documents. Rules in `docs/README.md`.
- `tools/snapshot.js`: saved pages to CSV, using the script's own `Core`. `tools/backup.js`: downloads documents and writes `docs/data/fichiers.csv`.
- `index.html`: the search page over `docs/data/`. No library, in French.
- `demo/template.html`, `demo/extract.js`, `demo/build.sh`: offline demo around the unmodified script. `demo/dist/` is generated and not committed.

## 5. Rules For Editing This Code
- **One file, no dependencies, no build step, `@grant none`.** Don't split the script.
- **Never use `innerHTML` with text from the site.** Everything goes through `h()`, which creates text nodes. Links go through `safeUrl` (http and https only).
- **The interface is in French**, simple words, because the users are. Code comments are in French too. Docs for AI and GitHub are in English.
- **Don't trust file names on the site.** `EAP_D_D` is the administrative page, `AC_D_Medical` is a promotion page although `AC_D` is about management posts, and "Adminstratif" is misspelled in the address. Trust column titles, block titles and button texts.
- **Never show a guess as a fact.** Unknown post count = `null`, not 0. A year the site has cut is not a zero.
- **Be gentle with the server:** two requests at a time at most (`slot`), a pause between pages, nothing read before the user opens the panel.
- **Bump `@version`** for every change users should receive.
- **A new page from the site = a new fixture + a test with values counted by hand.** Remove form tokens (`__VIEWSTATE`, digests) before saving it.
- **No personal data** in fixtures, demo or docs.
- **No lists of people in this public repo.** Candidate lists and results are listed with their official address only (`noms` = `oui ou possible`). `tools/backup.js --noms` refuses a folder inside the repo. When unsure, a document counts as containing names.
- **A copied document's path never changes** once written in `documents.csv`. A document gone from the site stays listed.

## 6. Fragile Bits & Landmines
- **Hard-won fixes:**
  - `parsePosts`: "50 10 TTA" means 50 + 10 (two employers), "1 318" is one number, "12 dont 3 réservés" is 12. Reading only the first number lost posts.
  - `yearOf`: exams (`eap`) count by **publication** year, contests by **session** year. A January exam belongs to the previous year's round; counting by exam date made one year empty and the next one double.
  - `shortTables` / `fullYears`: the site shows 12, 10 or 2 rows per table. Missing older rows looked like years with no posts and dragged the average down. The first visible year of a cut table is never averaged.
  - `listHref` in `parseDoc`: the candidate list is often an image link without text. It proves applications are closed.
  - `MA_D` has no "type" column: the type comes from the block title above the table (`isBlock`). Without it the page reads as 0 rows.
  - `dedupe`: the same contest sits on several pages, but two identical rows on **one** page are two contests. Mutations keep one row per staff group.
  - `_Ts` pages of the exams show 10 rows at a time; `fullPage` reads the page without `_Ts` instead.
  - `nextScreen`: next screens need a POST of the page's own form, with the link's argument percent-decoded.
  - `GAP_MAX = 16` days: longest gap seen between closing date and exam date on 3 notices. Below it, "à vérifier vite".
  - `readSure`: a failed page keeps its last good copy. A list that loses more than half its rows is believed only when a second reading says the same.
  - Regions: exams, transfers and promotions carry no region, so the filter never hides them. A region page opened on purpose is never emptied by it.
  - Link labels lie: "Formulaire" or "Avis" sometimes opens final results with names. `PEOPLE` in `tools/snapshot.js` also reads the file name and the column.
- **Not checked live:** the 17-page reading has only run on saved pages, because the site refuses connections from the development machine. `nextScreen` picks the right button on 55 real pages, but its request has never been sent to the site.
- **Skip on cleanup passes:** `retry` (SharePoint fills some lists late), the zero-width character filter in `clean`, and `skip: /^concours_ex_d$/`. That page lists the latest contests of every organiser; the script already reads them on the central page and the 12 region pages.
- **Pages never seen, only guessed:** 11 of the 12 region pages (all but Dakhla). The other pages were read correctly from real copies in `docs/snapshots/2026-12-26/pages/`.

## 7. Current State
- **Last shipped:** v3.1.0, with the regions setting, the last good copy and a diagnostic.
- **Archive:** 583 announcements and 2,382 document links from 34 pages. No document is copied yet, and 9 lists stop before their last screen (`docs/snapshots/2026-12-26/STATS.md`).
- **Working on now:** copying the documents from a computer in Morocco, and trying the script on the live site.
- **Next up:** see `TRAJECTORY.md`.

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
