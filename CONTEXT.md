# DRH Santé Assistant — AI Context File
_Last synced: 2027-01-01 @ dafe49f (+ v3.15.0: larger 🔄 button; the baseline stays v3.12.0: see §7)_

## 1. What This Is (Plain English)
- **In one sentence:** a button added to the HR website of Morocco's Ministry of Health that tells a doctor, pharmacist, nurse or technician which contests and exams are still open for them, and how many posts usually come up each year.
- **Why it exists:** the official site (`drh.sante.gov.ma`) dates from 2013. Announcements are spread over about 70 pages, never say when applications close, and give no overview.
- **Who uses it:** the author first, and any Moroccan health professional who installs it. The repo is public. People may make career decisions from these numbers, so a wrong number is worse than a missing one.
- **Two repositories for the HR site** (of four in all: [map](https://github.com/achma-learning/msps-data/blob/main/REPOSITORIES.md)):
  - `drh.sante---userscript` (this one, **public**): the script, its tests and demo, and `snapshot/`, a small dated copy of the figures without any name.
  - `drh-sante-docs` (**private**): the archive. Every page and document saved from the site, OCR in Arabic and French, and the lists of people. It has its own `CONTEXT.md`.
  - The path is one-way: documents → OCR → checked facts → `snapshot/`, written only by `tools/export.js` of the private repo.
- **Vibe:** a careful personal tool. One script file, no build step, but the statistics are taken seriously and tested on real pages.

## 2. How To Run It
- **Use it:** install Tampermonkey or Violentmonkey, open `drh-concours-stats.user.js` in raw view, accept the install, then go to any page of `drh.sante.gov.ma` and click "Assistant DRH" at the bottom right.
- **Setup once (only to run the tests):** Node 22 and Playwright 1.63 with Chromium. There is no `package.json`: `require('playwright')` must resolve globally or from a local, uncommitted `node_modules`.
- **Run dev (offline demo):**
  ```bash
  sh demo/build.sh && python3 -m http.server -d demo/dist 8765
  ```
  Then open http://127.0.0.1:8765.
- **Run the tests:** `node --test test/*.test.js` (99 tests, about 15 seconds).
- **Build / deploy:** none. The `.user.js` file is the product. Userscript managers update from the raw file on `main` (`@updateURL`), and only when `@version` goes up.
- **Required env vars:** none. No keys, no accounts.

## 3. Tech Stack
- **Language + runtime:** plain JavaScript in the browser. Node 22 for the tests only.
- **Framework / key libraries:** none in the script, on purpose. Playwright 1.63 in the tests.
- **What kind of project:** a userscript (`@grant none`, `@match *://drh.sante.gov.ma/*`).
- **External services:** it reads public pages of `drh.sante.gov.ma`, from that same site. Nothing is ever sent anywhere else. Other official sites are only linked.
- **CI:** `.github/workflows/release.yml` publishes a release when the script changes on `main`. It does **not** run the tests: run them before every merge. GitHub Pages is also still switched on, although the page it served moved to the private repo (`386c913`).

## 4. Code Map (The Important Files Only)
Open `drh-concours-stats.user.js` first. It has two halves:
- **`Core`** (top, starts at line 19): reads tables and computes numbers. No interface code. Exported for Node at the last lines of the file.
  - `PROFILES`: the 5 sections of the site (concours, eap, mutation, avancement, responsabilite), their pages and limits. **Start here to add a page.**
  - `parseDoc`: turns one HTML page into rows. `COLS` recognises the column titles.
  - `corpsButtons` / `historyCorps`: which staff group (Médical, Paramédical, Administratif) a page is about, from the site's own buttons.
  - `shortTables` + `fullYears` + `yearsFor`: which years are complete enough to be averaged.
  - `CLOSING` + `closingOf`: real closing dates copied from emploi-public.ma, matched on exam date, grade key and posts.
  - `EAP_NOTICES`: closing date and posts per employer of coming promotion exams, read by eye in the scanned notice.
  - `SNAPSHOT`: the data block written by `node snapshot/embed.js`. Never edit it by hand; a test compares it with the CSV files. `records` turns it into `FACTS` (checked notices, with `EXAMS` and `CONTESTS`) and `SHOWN` (what the site showed).
  - `merge`: the one list every figure is built on. Site rows, then past rows of the snapshot, then the checked notices, which win. `sources` says where the numbers come from. `lastResult`, `admission`, `tally`, `readClosing` read the facts.
  - Finished years only grow (owner's rule, 2026-12-30): in `merge`, a finished contest keeps the largest known posts unless a checked notice corrects it. `remember` / `revive` / `missing`: finished rows the snapshot lacks, kept in the browser under `drh-concours-stats:past:v1` and passed to `merge` as `kept`. A new snapshot that has them wins.
  - `STEPS`: people promoted "au choix" and eligible, per year and grade reached, from `snapshot/avancements.csv`. Shown by `stepsTable`.
  - `joined`: the nurses' exam to grade principal is one row on the site and five professions in the notice. It becomes one fact, with the detail in `parts`.
  - `gradeId`: the same grade under its different spellings. `POSTPONED` + `postponed`: contests put off to a later date, shown but counted once, at the new date. `UNDATED` + `undated`: postponed with no new date, so still counted in the announced year, with a note.
  - `statusOf`: open, probably open, to check, closed.
  - `forRole`, `forGrade`, `inRegions`: is this row for this profession, this current grade, these regions?
  - `LADDERS` + `stepOf`: the grades of each staff group in order, and the step (n) of a row.
- **`TEXTS`, `ROLES`, `SITE_MAP`, `SITES`, `ESSENTIALS`**: every label, profession and link. `epLinks` builds the emploi-public.ma searches, `GST` lists the 12 regional health groups, when each started and where it publishes.
- **`startApp`** (rest of the file): the panel.
  - `scan`: the "En ce moment" reading, 17 pages. `readLater`: history pages for the report. `readAll`: a whole section.
  - `tabStats` + `statsOf`: posts per year on every page, from `Core.merge` over the snapshot and the "En ce moment" reading. `now.past` keeps the contests and exams held since the snapshot. A year is marked `*` unless it is over and `SNAPSHOT.whole` covers it.
  - `loadRows`: one page, plus its next screens when the site cuts a list. `readSure` wraps it with the last good copy of each page.
  - `mineOnly`, `inPlace`, `gradePick`: the profession, grade and region settings applied to notices and to the report.
- `test/fixtures/`: real pages saved on 2026-12-26, signed out. The reference for "does it read the site correctly".
- `test/assistant.test.js`, `test/real.test.js`: run on those real pages. The other test files use invented pages, marked FICTIF.
- `snapshot/annonces.csv` and `snapshot/STATS.md`: 970 announcements, and the yearly statistics as of 2026-12-26. Generated by the private repo, so don't edit them by hand. The script uses the contests and exams; for the other sections the file counts announcements, not posts, so they stay out.
- `snapshot/faits-medicaux.csv` (60 exam rows, 246 contests), `snapshot/faits-paramedicaux.csv` (72 exam rows, 88 contests) and `snapshot/faits-administratifs.csv` (314 contests): closing dates, posts, invited and admitted, also generated.
- `snapshot/embed.js`: writes the CSV files into the script. `WHOLE` there names the complete histories and their first complete year. To add new data: run the export in the private repo, then `node snapshot/embed.js`, bump the version, run the tests. It writes nothing if a finished year would lose posts; `--baisse-verifiee` is only for an error proven by a notice.
- `snapshot/avancements.csv`: 120 rows, promotions by selection, 2017 to 2025. Empty = not published. Also generated.
- `test/bare.js`: the script with an empty snapshot, for the tests on invented pages.
- `RESCUE.md`: what to do when it worked before. `AGENTS.md`: the rules for every AI assistant, points here. `CLAUDE.md` holds one line, `@AGENTS.md`, because Antigravity reads the first and ignores the second.
- `demo/template.html`, `demo/extract.js`, `demo/build.sh`: offline demo around the unmodified script. `demo/dist/` is generated and not committed.

## 5. Rules For Editing This Code
- **One file, no dependencies, no build step, `@grant none`.** Don't split the script.
- **Never use `innerHTML` with text from the site.** Everything goes through `h()`, which creates text nodes. Links go through `safeUrl` (http and https only).
- **The interface is in French**, simple words, because the users are. Code comments are in French too. Docs for AI and GitHub are in English.
- **Don't trust file names on the site.** `EAP_D_D` is the administrative page, `AC_D_Medical` is a promotion page although `AC_D` is about management posts, and "Adminstratif" is misspelled in the address. Trust column titles, block titles and button texts.
- **Never show a guess as a fact.** Unknown post count = `null`, not 0. A year the site has cut is not a zero.
- **Be gentle with the server:** two requests at a time at most (`slot`), a pause between pages, nothing read before the user opens the panel.
- **Bump `@version`** for every change users should receive, and give that version its own `## [vX.Y.Z]` section in CHANGELOG. On `main`, `.github/workflows/release.yml` then publishes the release `vX.Y.Z` with the script attached and that section as notes. It fails if the script changed but `@version` did not.
- **A new page from the site = a new fixture + a test with values counted by hand.** Remove form tokens (`__VIEWSTATE`, digests) before saving it.
- **No personal data** in fixtures, demo or docs.
- **Baseline rule (owner, 2026-12-30):** no refactoring, renaming or clean-up on the side. Each change is asked for, and ends with a line in CHANGELOG.
- **Nothing from the archive is committed here by hand:** no document, no list of people, no link to a list. A fact read by OCR arrives only through the export, once checked.

## 6. Fragile Bits & Landmines
Documented as it is on 2026-12-30. Nothing below is a to-do: change it only when the owner asks.

- **Years and averages (the numbers people read):**
  - Two tabs, two rules for "complete year". `Core.report` (Rapport) counts the current year once no new contest can still fit in it (`yearIsClosed`); `statsOf` (Statistiques) never does. On 2026-12-30, with the snapshot alone, all medical contests average 891.8 a year in Rapport and 991.3 in Statistiques. They agree again on 1 January.
  - `SNAPSHOT.whole` has a first year but no last year. On 1 January the year just ended counts as complete, in both tabs, even if nobody refreshed the snapshot. Example: Béni Mellal-Khénifra, 27 December 2026 (8 posts) is after the snapshot's date, so it is missing from 2026 if the site drops it before this browser has read it. **Refresh the snapshot each January.**
  - `SNAPSHOT.read` is still 2026-12-26 although 98 contests were added on 2026-12-30. It is not only a label: it separates "over" from "coming" in `merge`, `remember`, `readClosing` and `scan`. `embed.js` takes it from the title of `STATS.md`, which also still says 872 announcements for 970 rows.
  - `today` is computed once, when the page loads. A tab left open overnight keeps yesterday's statuses.
- **Facts typed by hand in the script, which go stale:**
  - `CLOSING`, `EAP_NOTICES`, `GST`, `SITES`, `EP_CORPS`, `EP_HOSPITALS` and `EP_REGIONS` (numeric codes of emploi-public.ma). After 10 January 2027 every row of `EAP_NOTICES` is past; after 28 March 2027 every row of `CLOSING` is.
  - Sentences tied to one case: `postponedNote`, `statsOf`, `tabData` and `toCsv` say "octobre 2022", "début 2023" or "Laâyoune du 27/10/2024" in plain text, and `contestResults` tests for `2025-01-26`. A new row in `POSTPONED` or `UNDATED` would show the old sentence.
  - `POSTPONED` matches a whole day and region, not a grade: any medical row of that day is left out, also when its region is unknown.
  - `statsOf` still holds the sentence "Des concours médicaux et administratifs de 2022 à 2024 manquent…", untrue since v3.12.0. It shows only if a contest has no staff group.
- **The same thing written in several places (change all of them):**
  - The version: `@version` and `VERSION`. The address: `@updateURL`, `@downloadURL` and `UPDATE`. Tests compare them, except `@updateURL`.
  - The 12 regions: `REGIONS`, `REGION_PAGES` (the site's spelling), `EP_REGIONS`, `GST`, plus `REGION_WORDS` for the misspellings. `SNAPSHOT` stores a region as its **position** in `REGIONS`: after any reordering, run `embed.js` again (a test catches it).
  - Months: `MONTHS` (no accents, to read) and `MONTH_NAMES` (to show). Known pages: `PROFILES.seeds` and `SITE_MAP`. Counting per year: `summarize` and `statsOf`.
  - Two different buttons are both called "Copier le diagnostic": the Guide tab's and the one of `emptyState`.
- **Works because of an order, or by luck:**
  - First match wins in `REGIONS`, `COLS`, `LEVELS`, `JOBS`, `LADDERS` and `PROFILES`. "Infirmier auxiliaire" must stay above "Infirmier".
  - `FACTS`, `SHOWN` and `STEPS` are computed while the file loads, so `REGIONS`, `PROFS` and `LEVELS` must stay above the snapshot block. The two marker comments around it are searched for by `embed.js` and `test/bare.js`: don't edit them.
  - `parsePosts` adds up employers only when a cell names one (TTA, GST, AMSD, "agence") or has a colon. `720 30` gives 720, and `50 100` gives 50,100, read as a thousand separator. Neither form appears in the rows of the saved test pages.
  - `dedupe` needs the same publication date and posts on both pages. If the site corrects one page only, the contest counts twice until a checked notice covers it.
  - `taught` remembers which staff group a page belongs to, from buttons seen earlier. The same address can therefore be understood differently depending on what was read before.
  - `guessMap` reads a table without a header by the look of its cells. Those rows are flagged `guessed`.
  - `gstNote` expects at least one link for every GST that has a start date. A date alone would break the "En ce moment" tab.
- **Browser storage:** keys `drh-concours-stats:` + `role`, `grade`, `regions`, `now:v3`, `copies:v4:<section>`, `past:v1`, and `v3:<section>` in the session. If the shape of a row changes, raise the number in the key, or old copies are read with the new code. A full storage is ignored without a message.
- **Tests, demo, release:**
  - Every browser test freezes the clock at 2026-12-26. What happens in January 2027 or later is not tested.
  - Playwright's version is written nowhere but in §2: there is no `package.json`.
  - `demo/build.sh` wraps the script in a function that replaces `location`, `fetch`, `sessionStorage` and `localStorage`. Code that uses `window.fetch` or `window.location` would escape the demo.
  - What is on `main` is live at once: new installs read the raw file, whether or not the release worked. If the script changes without a new `@version`, the release fails but the file is already served.
  - The release notes are the CHANGELOG section `## [vX.Y.Z]`, up to the next `---` line. Keep that format.
  - In `snapshot/embed.js`, the comment above `WHOLE` says the medical contests are left out. They are in since v3.12.0: the code is right, the comment is old.
  - A few explanations sit above the wrong function in the script: the one for `EAP_NOTICES` is above `POSTPONED`, the one for `yearOf` is above `merge`.
- **Public history:** the first archive (`07ce068`, removed in `386c913`) stays readable in git. It holds 2,382 links to the ministry's own documents, some of them lists of people. No list was ever copied. No key or password was found in the whole history (checked 2026-12-30).
- **Hard-won fixes:**
  - `parsePosts`: "50 10 TTA" means 50 + 10 (two employers), "1 318" is one number, "12 dont 3 réservés" is 12. Reading only the first number lost posts.
  - `yearOf`: exams (`eap`) count by **publication** year, contests by **session** year. A January exam belongs to the previous year's round; counting by exam date made one year empty and the next one double.
  - `shortTables` / `fullYears`: the site shows 12, 10 or 2 rows per table. Missing older rows looked like years with no posts and dragged the average down. The first visible year of a cut table is never averaged.
  - `listHref` in `parseDoc`: the candidate list is often an image link without text. It proves applications are closed.
  - `MA_D` has no "type" column: the type comes from the block title above the table (`isBlock`). Without it the page reads as 0 rows.
  - `dedupe`: the same contest sits on several pages, but two identical rows on **one** page are two contests. Mutations keep one row per staff group.
  - `_Ts` pages of the exams show 10 rows at a time; `fullPage` reads the page without `_Ts` instead.
  - `regionFrom`: a history page takes the region of the page that links to it only inside `ConcoursRegion/`. Five regions link to the national list; without this rule its central contests were counted twice, under L'Oriental.
  - `nextScreen`: next screens need a POST of the page's own form, with the link's argument percent-decoded.
  - `GAP_MAX = 38` days: longest gap between closing date and exam date over 260 ministry contests on emploi-public.ma (median 9). Below it, "à vérifier vite". It was 16, from 3 notices, and wrong for 43 of the 260.
  - Checked facts: the closing date of a coming exam is used only while the site shows the same posts (`readClosing`, like `CLOSING` and `EAP_NOTICES`), because it can be postponed.
  - Medical facts are checked by eye. `null` is unknown and shows `—`; `0` means the document says nobody. `tally` divides only by the posts of the contests whose number is published, and the report marks such a figure with `*`.
  - A few exams have slightly more people admitted than invited, because some lists are missing on the site. The notice can also offer more posts than the site shows (20 December 2026: 660 against 550), because the site leaves out some regional groups.
  - `merge` must never count a contest twice. It matches on date, staff group, region and posts, and accepts a grade spelled differently ("Infirmier(e)"), except between doctor, pharmacist and dentist. "Région non précisée" can be the same contest as a named region (Rabat, 26 January 2025).
  - A coming contest missing from the live site is not added from the snapshot: it may have been cancelled. If the site's number differs from the snapshot's, the site changed after the check, so the site wins, except when it lowers the number of a finished contest.
  - `remember` skips rows without a region (they would double the region's row) and waits 30 days after the exam, because the site can still move the date.
  - `POSTPONED`: four medical contests of October 2022. A second notice (22 and 23 September 2022) postponed each one; same posts again in January and February 2023. Excluded in `report` and `tabReport`, from the totals and from the count of years. The nurses' contests of the same days did take place.
  - `CLOSING` goes stale: new contests need new rows and a new `CLOSING_READ`, then a version bump. Two rows must never share exam date, grade and posts (a test checks it).
  - The script can't read emploi-public.ma itself: `@grant none` keeps it on the DRH site. Hence dates written in the file.
  - emploi-public.ma searches: `key_word` finds nothing for the ministry, so filter by `corps`. Dates are day first (`31-12-2026`); another order is ignored without a warning. A notice for several grades carries no `corps`, so the hospital search has none.
  - `readSure`: a failed page keeps its last good copy. A list that loses more than half its rows is believed only when a second reading says the same.
  - Grades: exam and promotion rows carry the grade they lead **to**, not the one you hold. So `forGrade` keeps step n + 1. An unknown or shared grade is always shown.
  - "Étape" is the grade's place in the staff group, never the "échelon" (pay step). Ladder lengths come from the decrees named above `LADDERS`; two of them (rédacteurs, auxiliary nurses) come from published pay grids and the site's own exams.
  - GST: publishing is moving from the DRH site to the regional groups, region by region. The script only links to them: `@grant none` can't read another site. Update `GST` and `GST_READ` when a group starts or opens a website.
  - Regions: exams, transfers and promotions carry no region, so the filter never hides them. A region page opened on purpose is never emptied by it.
- **Live check (2026-12-26, v3.3.0):** all 17 pages read without failure in a real browser, 24 to 36 rows per region page. The development machine itself can't reach the site. On 2026-12-30 the owner exported 669 contests with v3.11.0, including older ones that sit behind the "next" screens, so `nextScreen` works in a normal browser. The site's firewall refuses those screens to automated browsers: don't try to get round it. Two history pages answered 404 that day (`Concours_Ex_D_Medical_D_CS`, `SConcours_Ex_D_Medical_D_BMK`).
- **Skip on cleanup passes:** `retry` (SharePoint fills some lists late), the zero-width character filter in `clean`, and `skip: /^concours_ex_d$/`. That page lists the latest contests of every organiser; the script already reads them on the central page and the 12 region pages.
- **Region pages:** all 12 are read live; only Dakhla has a fixture. The other pages were read correctly from the real copies kept in the private archive.

## 7. Current State
- **Baseline:** v3.12.0, commit `8951865`. ✅ Known good: confirmed on the live site by the owner on 2026-12-30, and 97 of 97 tests pass on saved pages. If something breaks later, compare with this commit first. Steps: [`RESCUE.md`](./RESCUE.md).
- **Last shipped:** v3.15.0: the 🔄 icon is three times as wide as high and framed in blue, on purpose (owner). Not yet confirmed on the live site. Before it, v3.14.0: three buttons, three jobs. "Actualiser les annonces" (🔄, `reload`: `scan(true)`), "Actualiser la rubrique" (`readAll`, report and data only), "Mettre à jour le script" (🔼, `update`: link to `UPDATE`). 🔄, 🔼 and ✕ are icons on the title line of every tab, with their name in `data-tip`; the "En bref" box has the first two with the full name. Keep the object in each name: the owner mixed up the short ones. Not yet confirmed on the live site. Before it, v3.13.0: `ESSENTIALS`, 13 basic texts linked to the wiki, filtered by the chosen profession (`essentialsFor`; fifth value = professions, none = everyone). Same list and same names as `docs/essentiel.md` in `msps-data`: change both together. Not yet confirmed on the live site. Before it, v3.12.0: the 98 older contests of 2022 to 2024 that the site cuts off, all read in their notice; contests count as complete from 2023 (`WHOLE` in `snapshot/embed.js`), 2022 stays out of the averages because it starts in the year. v3.11.0: administrative facts, promotions per year, finished years that never drop, browser memory of finished contests. v3.10.0: update button (`UPDATE`, a plain link to `@downloadURL`). v3.9.0: "Statistiques" tab on every page, version next to the name. v3.8.1: the national list no longer takes the region of a page that links to it. v3.8.0 (203 checked medical contests, October 2022 settled) was read on the live site by the owner on 2026-12-30.
- **Known limits:** people invited and admitted are unknown for those 98 contests. L'Oriental, 2 October and 25 December 2022 (25 doctors, 3 pharmacists each), may be one contest counted twice: no notice proves it, so both are kept.
- **Archive:** in `drh-sante-docs`, with 4,078 listed documents copied. Every one is read. Medical, paramedical and administrative contest facts and promotions are exported; transfers and management posts are not (T040).
- **Working on now:** nothing. The hourly review is off; the owner decides what comes next.
- **Next up:** see `TRAJECTORY.md`.

### How a number gets here
1. The site's page gives the announcement: date, grade, region, posts. Long lists are cut without a warning.
2. The official notice is copied from Morocco and read: text layer if it is sound, else OCR, else by eye. OCR is good at words and bad at digits, so every number is compared with the page.
3. Only checked values, without names, go through `tools/export.js` of the private repo to `snapshot/`, then `node snapshot/embed.js` writes them in the script.
4. A finished year only goes up, unless a notice proves a double count.

The full account, with the dead ends and the numbers to trust less, is `METHODS.md` in `drh-sante-docs` (private).

### Open problems
- **January:** 2026 counts as complete on 1 January even if its last contests are missing. Refresh the snapshot (T048).
- **A cut list looks complete.** 504 doctors' posts of 2022 to 2024 were missing although every test passed. What found them: "Lire tous les concours", then "Exporter en CSV", in the owner's own browser. The site's firewall refuses automated browsers on the "next" screens; don't work around it.
- **Only contests can be recovered that way.** Exams, transfers, promotions and management posts still stop where the site cuts them.
- **L'Oriental 2022:** 28 posts may be counted twice (see "Known limits").
- **Health groups (GST) and hospitals** publish elsewhere, and the script can only link to them (T034, T035).
- **No development machine reaches the site,** so a new version is tested on saved pages. Only the owner can confirm it on the live site.

## 8. Update Protocol (Verbatim)
> **For the AI Assistant:** When asked to "Update CONTEXT.md":
> 1. Re-run Phase 0 — check for new or changed `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.github/` files, merge what's new, and re-run Phase 3 so each of them still points to `CONTEXT.md`.
> 2. Re-scan the tree, manifests, and `.github/workflows/` for drift.
> 3. Read our recent conversation for new decisions, fragile bits discovered, or shifted goals.
> 4. Refresh the `_Last synced_` line with today's date and current commit SHA.
> 5. Rewrite — do not append. One clean source of truth. Preserve still-true content, revise the rest.
> 6. Keep §1 and §2 in plain English. Keep the file under ~200 lines.
