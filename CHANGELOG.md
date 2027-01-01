# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html). The version is the `@version` line of `drh-concours-stats.user.js`.

**How to read this:**
- Newest first. Dates are commit dates. The whole history is here; search it (`Ctrl+F`) for an error message, a file name or a feature.
- `(a3f291)` is a short SHA — `git show a3f291` to see the diff.
- Entries explain symptom + cause, not just "fixed."
- Last known-good commit: search for `✅`. The first hit from the top is the newest version or change that was checked and worked.

---

## [Unreleased]

---

## [v3.15.0] — 2027-01-01
_Tested on saved pages only; the owner has not confirmed it on the live site yet. Known good: v3.12.0._

### Changed
- 🔄 "Actualiser les annonces", on the title line, is larger than 🔼 and ✕, three times as wide as it is high on a computer and twice on a phone (480 pixels wide or less), and has a blue frame: it is the button used most, and the owner asked for it to stand out. `(T055)`

### Fixed
- On a phone, 🔄 and ✕ were drawn smaller than 🔼. Cause: a size rule for narrow screens, written for the old text buttons, still applied to them.
- The test "mobile, clair et sombre" failed now and then: it scrolled the report while the history was still loading and the panel redrew. It now waits for the end of the reading. The script was not at fault.

---

## [v3.14.0] — 2027-01-01
_Tested on saved pages only; the owner has not confirmed it on the live site yet. Known good: v3.12.0._

### Added
- Three small buttons on the title line, on every tab: 🔄 "Actualiser les annonces", 🔼 "Mettre à jour le script", ✕ "Fermer". Their name shows when the mouse is over them (owner's drawing).
- 🔄 is new on most tabs. It reads the DRH site again. From a tab that this reading does not feed (Rapport, Données, Liens, Guide), it opens "En ce moment", where the result shows. It waits, greyed out, until a profession is chosen. `(T054)`

### Changed
- Each button now says what it renews. Symptom: "Mettre à jour" and "Actualiser" were easily taken for each other (owner). Cause: both are French for "refresh", and neither named its object. "Mettre à jour" is now "Mettre à jour le script". "Actualiser" is "Actualiser les annonces" in "En ce moment", and "Actualiser la rubrique" in the report, where it reads the whole section again.
- The long buttons, with the same emoji and the full name, are together in the box of "En ce moment".
- A name shown on hover goes below its button when there is no room above.

---

## [v3.13.0] — 2027-01-01
_Tested on saved pages only; the owner has not confirmed it on the live site yet. Known good: v3.12.0._

### Added (script)
- "L'essentiel à connaître", a folded list in the "Liens" tab: the basic texts of the chosen profession, each with a simple name in French and Arabic. 11 for a doctor, 10 for a nurse or health technician; the other professions see the 7 common ones, and "Tout voir" all 13. Nothing else in the panel changes. They open in the wiki `msps-data`. Asked by the owner: new recruits had no short list of what to read first. `(T051)`

_The entries below changed the project's files, not the script._

### Added
- `RESCUE.md`: how to get back to the known-good version, tell a fault of the script from a change of the site, and find the commit that broke it.
- `CLAUDE.md`: sends every new Claude Code session to `CONTEXT.md` first. Nothing did before.
- `AGENTS.md`: the rules for any AI assistant, and how to go on when the owner is away. They were in `CLAUDE.md`, which Antigravity ignores; that file now only points there. The January refresh has a reminder that opens by itself, in `msps-data`.
- `AGENTS.md` links to the map of the four repositories, kept in `msps-data`.

### Changed
- `CONTEXT.md` describes the script as it is at the baseline (v3.12.0, `8951865`): every weak point is in section 6, and outdated lines are corrected. `CHANGELOG.md` cites the commit of every version, and `TRAJECTORY.md` is up to date.
- `CONTEXT.md` section 7 says how a number reaches the script and lists the open problems, for the next AI agent. `TRAJECTORY.md` gains the January refresh (T048) and the grades page (T049).

---

## [v3.12.0] — 2026-12-30
_Commit `caab2fc`, merged in `8951865`: the baseline. ✅ known good (8951865): confirmed on the live site by the owner on 2026-12-30, and 97 of 97 tests pass._

### Added
- 98 older contests (1,467 posts: 43 medical, 55 administrative and technical), found by the owner's CSV export and read in their 74 official notices. The site shows them only behind its "next" screens. Medical posts: 140 in 2022, 1,250 in 2023 (was 935), 791 in 2024 (was 682).

### Changed
- 2023, 2024 and 2025 count as complete years for every contest, so they lose their `*` and enter the yearly average. 2022 is shown but stays out of the average: the site starts during that year.

### Fixed
- Ministry contests on the national medical list said "Région non précisée" and "Direction régionale". The address of their notice tells them apart.

---

## [v3.11.0] — 2026-12-30
_Commits `9d5ae89`, `e19f0ab`, `bd50587`. Used on the live site on 2026-12-30: the owner read every contest and exported 669 of them._

### Added
- A GitHub Release for each new version, with the script attached, published by `.github/workflows/release.yml` when the version reaches `main`. This is the first one. `(bd50587)`
- People invited to 46 more administrative contests. `(e19f0ab)`
- 259 administrative and technical contests, checked in the notices, candidate lists and results: closing date, posts, people invited and admitted. The "Administratif" and "Technicien" choices now show "avis officiels vérifiés".
- "Statistiques" shows the promotions by selection ("avancement au choix"): people promoted per year and per grade, 2017 to 2024, out of how many eligible. It names the next step of the grade you chose. "—" means not published. Nothing was found for doctors.
- Finished contests and exams the snapshot lacks are kept in the browser once read, 30 days after the exam, so they stay when the site removes them. Date, grade, region and posts only.
- `node snapshot/embed.js` refuses to write when a finished year would lose posts. `--baisse-verifiee` allows it, for a mistake proven by a notice.

### Changed
- The total of a finished year never goes down. If the site lowers or empties the number of a finished contest, the larger known number stays. Only a checked notice corrects it. A higher number on the site is followed, as before.
- 40 posts of Laâyoune (27 October 2024), postponed without a new date, stay counted in 2024, with a note.

### Fixed
- "Administrateur 2e grade Total" and "Administrateur 2e grade" were two grades, because the site leaves the word "Total" in some rows. They are one.

---

## [v3.10.0] — 2026-12-30
_Commit `aaee3a7`. Reached `main` inside v3.11.0, so it has no release. Checked on saved pages. The update page of the browser extension was not tried._

### Added
- "Mettre à jour" button next to "Fermer". It opens the script's file on `main`; Tampermonkey or Violentmonkey then shows its own update page. It is a plain link, so the script still connects to nothing outside the DRH site.
- The "Statistiques" tab says that older medical and administrative contests of five regions are missing from the snapshot, and that the full report is higher.

### Fixed
- Leftovers of merging 3.8.1 and 3.9.0: v3.8.0 was described twice in the README, and "Last shipped" twice in CONTEXT. The code itself had merged cleanly.

---

## [v3.9.0] — 2026-12-30
_Commit `18b48f1`. Checked on saved pages, not yet on the live site._

### Added
- "Statistiques" tab on every page of the DRH site: posts per year for contests and promotion exams, as a chart and a table, for the chosen profession and regions. Past years come from the snapshot, so the tab also works when the site doesn't answer. Before, the chart existed only on the section pages.
- The version is written next to the name: "Assistant DRH - ver : 3.9". A final `.0` is left out.

---

## [v3.8.1] — 2026-12-30
_Commits `44d4805`, `04b64e7`. Checked on every saved page, not yet on the live site._

### Fixed
- Contests of the national list were counted a second time, under L'Oriental: the central contest of 3 January 2027 (74 posts) and Rabat, 26 January 2025 (30 posts). Cause: five region pages link to the same national list, and the list took the region of the first page that linked to it. Only pages of the site's `ConcoursRegion` folder now receive a region. The same rule applies to the "En ce moment" tab.
- The copies of pages kept by the browser are read again once, because they held the wrong region.

### Corrected
- v3.8.0 said 935 medical posts in 2023 and 682 in 2024. That is what the checked notices give, but the archive misses older contests of L'Oriental, Souss-Massa, Marrakech-Safi, Guelmim and Laâyoune, whose lists the site cuts after 12 rows. The live report, which reads further, is higher.

---

## [v3.8.0] — 2026-12-30
_Commit `e6e8965`. Read on the live site by the owner on 2026-12-30, which showed the double count fixed in v3.8.1._

### Added
- 95 older medical contests, January 2023 to October 2024, checked in the official notices, lists and results: 203 medical contests in all. Posts per year: 935 in 2023, 682 in 2024, 933 in 2025, 593 in 2026, 112 in January 2027.
- Three professions that only a notice announces, 52 posts: 45 doctors (Drâa-Tafilalet, 5 February 2023), 4 dentists (Laâyoune, 8 October 2023), 3 dentists (Marrakech-Safi, 25 February 2024).

### Changed
- The four medical contests of October 2022 (183 posts) are no longer "À vérifier". A second official notice postponed each one, and the same posts opened in January and February 2023. The report says so, with the new date, and counts them once, in 2023.
- Fès, 3 November 2024, doctors: 28 invited, 15 admitted (unknown before).

---

## [v3.7.0] — 2026-12-27
_Commit `3e23565`. Checked on saved pages, not yet on the live site._

### Added
- Nurses and health technicians: 88 contests and 72 exam results checked in the official documents, shown like the medical ones: posts, people invited, people admitted and closing dates, by year, grade and region.
- Contest posts for nurses: 2,971 in 2022, 3,241 in 2023, 3,056 in 2024, 4,225 in 2025, 5,361 in 2026, 439 in January 2027. The contests start in October 2022, so 2022 is not used in the average.
- The nurses' exam to grade principal has a detail by profession: nurses, midwives, technicians, rehabilitation, social assistants.
- A coming exam shows the closing date of its notice, as long as the site still shows the same posts.

### Changed
- Four medical contests of October 2022 (Béni Mellal, Fès, Tanger, Casablanca: 11 rows, 183 posts) look cancelled and held again in early 2023. They are marked "À vérifier", stay visible in the data, and are left out of every total.
- The snapshot now holds the older contests of the 12 region pages. Medical contests: 886 posts in 2023 and 679 in 2024, mostly from the site alone.

### Fixed
- An exam that the site splits into several rows, one per employer, counts its invited and admitted people once.
- A grade spelled differently on the site ("auxiliare", "de 1er grade", "Infirmier(e)") finds its notice.
- A result just under 100 % is no longer rounded up to 100 %.

---

## [v3.6.0] — 2026-12-26
_Commit `75f87d3`. Checked on saved pages, not yet on the live site._

### Added
- Under each "Postes par an" chart, where the numbers come from: official notices checked, or the site alone. The data table and the CSV say it row by row.
- Past contests and exams that the site no longer shows are filled in from `snapshot/annonces.csv`. (T028)
- `snapshot/embed.js` writes the snapshot into the script. A paramedical or administrative facts file only needs to be exported and embedded; the code does not change.

### Changed
- "Postes par an", the average, the typical year, the trend, the totals and the regions all count the same rows: the site, corrected by the checked notices. Doctors' exam of 20 December 2026: 660 posts, not 550. Dentists and pharmacists on the same day: 55 and 51, not 30 and 20.
- Contests found only in a notice now count in every total, once. With the snapshot alone, medical contests come to 102 posts in 2024, 933 in 2025 and 593 in 2026. When the 12 region pages are read, 2024 is higher, because those pages list more old contests.
- The contest of 26 January 2025 in Rabat, listed twice by the site, counts once.
- If the site changes a number after the snapshot date, the site's newer number is used.

### Fixed
- "Non annoncé sur le site" was wrong for 10 of the 12 contests it marked: the site's region pages do show them. The mark is now "Avis seul, absent des pages lues" and depends on the pages really read.

---

## [v3.5.0] — 2026-12-26
_Commit `a846f9c`. Checked on saved pages, not yet on the live site._

### Added
- Contest report, for doctors, pharmacists and dentists: posts, people invited per post and people admitted, by year, region and profession, since May 2023. The full list opens below, 106 contests one by one.
- 12 contests that a notice opens but the site never announced, marked "Non annoncé sur le site".

### Changed
- People invited to the medical exams are no longer shown as approximate: every list was compared with its page.

### Fixed
- December 2022: 312 and 501 doctors invited (principal and exceptional), not 321 and 492. One exam centre had been read the wrong way round.

---

## [v3.4.0] — 2026-12-26
_Commit `37ecdd7`. Checked on saved pages, not yet on the live site._

### Added
- Exam report, for doctors, pharmacists and dentists: people admitted and posts for each exam since December 2020, with the closing date and the approximate number of people invited. It follows the chosen profession and grade.
- "En ce moment": the last known result for the same grade, such as "352 admis pour 462 postes".
- "Données" and the CSV export: real closing dates of past medical exams and contests.
- `snapshot/faits-medicaux.csv`: these facts, without names, written by the private repo's export. A test proves the script says the same.

### Fixed
- The exam report still said that the status was an estimate when every closing date shown was known.

---

## [v3.3.1] — 2026-12-26
_Commit `c50fcae`. ✅ v3.3.0 checked on the live site: all 17 pages read, no failure. v3.3.1 itself checked on saved pages._

### Added
- Closing date (5 January 2027) for the doctors', pharmacists' and dentists' promotion exams of 10 January 2027, read by eye in the official notice. They showed only "À vérifier vite".
- For these exams, the posts per employer (ministry and 5 GST). The site shows one total, but the notice gives each employer its own posts.

---

## [v3.3.0] — 2026-12-26
_Commit `832ebd7`. ✅ Checked on the live site: all 17 pages read, no failure._

### Added
- Your current grade, asked after the profession and changeable at the top. Each grade shows its place in the staff group: "étape 2/4". The panel then keeps the exams and promotions for the next grade, and says how many notices it leaves out. (#3, part 2)
- "Pas encore recruté": contests only.
- Report: the grade filter starts on your next grade, and any other grade can be picked. Every grade in it shows its step.
- Links tab: the 12 regional health groups (GST), whether each one has started, and where it publishes. Own websites for Tanger, Rabat and Fès; emploi-public.ma for Souss-Massa, Laâyoune and Casablanca, where no own website was found.

### Changed
- The GST note now says that these groups also run their own promotion exams, and links to an address for each of the 6 that have started.

---

## [v3.2.0] — 2026-12-26
_Commit `8e0c1c3`. Checked on saved pages, not yet on the live site._

### Added
- Real closing dates for the 16 coming ministry contests, copied from emploi-public.ma on 2026-12-26, with a link to the official page of those still open. They are used only when exam date, grade and number of posts all match.
- Ready-made searches on emploi-public.ma for the chosen profession and region, in the "Liens" tab.
- Note for the six regions whose health group (GST) recruits on its own: those contests are not on the DRH site.
- "Date limite" column in the Excel export.

### Fixed
- A closed contest could show as "Probablement ouvert" — caused by assuming at most 16 days between closing and exam. Over 260 ministry contests the real gap goes from 2 to 38 days, and 43 exceed 16. The limit is now 38.
- A contest whose closing date had passed disappeared instead of moving to "Dépôt clos, épreuve à venir".

---

## 2026-12-26 — two repositories

### Added
- `snapshot/`: the announcements and yearly statistics of 2026-12-26, without names or links, written by the private repo's export. `(386c913)`

### Removed
- `docs/`, `tools/` and `index.html` moved to the private repository `drh-sante-docs`, because the archive will hold lists of people. `(386c913)`

---

## [v3.1.0] — 2026-12-26
_Checked on saved pages, not yet on the live site._

### Added
- "Régions" setting: tick one or several, with or without the central administration. It filters the notices, the button's count, the report and the data, and says how many notices it hides. `(50616dc)`
- Diagnostic text in the Guide tab: pages read, failures and settings, to send when something is missing. `(50616dc)`

### Fixed
- Report totals dropped when a page of the site failed — caused by dropping that page's rows. Its last good copy is now used, with its date. ✅ verified (50616dc): 80 of 80 tests pass. `(50616dc)`

---

## 2026-12-26 — archive and search page

### Added
- `docs/`: snapshot of the site on 2026-12-26, 583 announcements and 2,382 document links from 34 pages, so nothing is lost if the site removes them. `(07ce068)`
- `index.html`: search page over the archive, in French, ready for GitHub Pages. `(07ce068)`
- `tools/backup.js` copies the documents and records broken links. Lists of people are never copied into this public repository. `(07ce068)`

### Changed
- The README image moved from `docs/` to `assets/`, because `docs/` is now the archive. `(07ce068)`

---

## 2026-12-26 — tests, demo and project docs

### Added
- `README.md`: what the script does, how to install it, and a real screenshot. It only held the repository's name. `(34fa186)`
- `TRAJECTORY.md`: the final goal and the to-do list, built from the requests made so far. `(c98f29d)`
- `CONTEXT.md`: what the project is, how to run it, and what not to break, for the next AI assistant. `(2683e61)`
- Offline demo (`demo/`): the unmodified script runs on rows taken from the saved real pages by `demo/extract.js`. The site cannot be reached from the development machine. `(ded5e6a)`
- 68 tests in 6 files. `real` and `assistant` run on real pages saved on 2026-12-26 (`test/fixtures/`), against totals counted by hand. ✅ verified (c734f9f): `node --test test/*.test.js`, 68 of 68 pass. `(c734f9f)`

### Fixed
- The demo showed 73 240 exam posts for doctors in 2025 — caused by a dropped line break that glued `720` and `30 TTA`. The script itself was right. ✅ verified (e1610ff): 69 of 69 tests pass. `(e1610ff, ded5e6a)`

---

## [v3.0.0] — 2026-12-26
_First version stored in this repository; no tag yet. "Changed" and "Fixed" compare it with v2.1.0, which was only shared as a file. Checked on saved pages, not yet on the live site._

### Added
- "En ce moment" tab: what is still open for your profession, read from 17 pages (5 sections, 12 regions), most urgent first. The button now appears on the whole site with a count. `(4f3ad05)`
- Profession setting (doctor, pharmacist, nurse, technician, dentist, administrative): everything else is filtered out, and fewer history pages are read. `(4f3ad05)`
- "Liens" tab: the Médical / Paramédical / Administratif buttons found on the current page, all known pages of the 5 sections, and official websites. `(4f3ad05)`
- "Année typique" (median), reliability with its reasons, and an exact Mann-Kendall trend test, because one exceptional year distorts the average. `(4f3ad05)`
- Lists cut into screens by the site (`AC_D`) are read to the end by submitting the page's own form. `(4f3ad05)`
- "Nouveau" mark on notices that were absent from the previous reading. `(4f3ad05)`
- Automatic updates through `@updateURL`, active once the file is on `main`. `(4f3ad05)`

### Changed
- **Breaking:** the script has a new name, so userscript managers install it beside older copies. Delete the old one, or it may open in place of v3. `(4f3ad05)`
- Exams are counted by publication year instead of exam date: a January exam belongs to the previous year's round. Contests still use the exam date. `(4f3ad05)`
- The panel opens on "En ce moment" instead of the report. A link ending in `#drh-stats` still opens the report. `(4f3ad05)`

### Fixed
- `Aucun tableau reconnu sur cette page.` on `MA_D` (mutations) — caused by requiring a "type" column that this page does not have. The type now comes from the block title. `(4f3ad05)`
- Too few posts on some exams (720 instead of 750) — caused by reading only the first number of cells such as `720 30 TTA`, shared between two employers. `(4f3ad05)`
- Averages too low — caused by counting as zero the years that the site hides (12, 10 or 2 rows per table). History pages are read, and unproven years are left out. `(4f3ad05)`
- Closed contests shown as open — caused by candidate lists that are image links without text. `(4f3ad05)`
- "Liste des candidats" opened the notice — caused by taking the first link of a cell that holds both. `(4f3ad05)`

---

## 2026-12-26 — first commit
- Project started: the repository with its name only. Versions 1 to 2.1.0 were shared as files before it existed, so they have no commit to cite here. `(3a6bc9a)`

---

[Unreleased]: https://github.com/achma-learning/drh.sante---userscript/compare/v3.15.0...HEAD
[v3.15.0]: https://github.com/achma-learning/drh.sante---userscript/releases/tag/v3.15.0
[v3.14.0]: https://github.com/achma-learning/drh.sante---userscript/releases/tag/v3.14.0
[v3.13.0]: https://github.com/achma-learning/drh.sante---userscript/releases/tag/v3.13.0
[v3.12.0]: https://github.com/achma-learning/drh.sante---userscript/releases/tag/v3.12.0
[v3.11.0]: https://github.com/achma-learning/drh.sante---userscript/releases/tag/v3.11.0
