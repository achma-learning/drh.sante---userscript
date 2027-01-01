# TRAJECTORY
_Last synced: 2027-01-01 @ ab67f41 · built from: my requests (chat) + GitHub issues #3, #5 and #7_

## 🎯 Final Goal
An "intelligence button for health professionals" on the Ministry of Health's HR site: a guide buddy that knows the current open contests for my profession, gives quick access to the relevant websites, and shows statistics like a statistics professor would, but easy to read. It covers contests, exams, mutations, promotions and management posts, for the central administration and the 12 regions. It shows current and past years, fed by a snapshot without names that comes from the private archive (`drh-sante-docs`).

**Done when:**
- [ ] The button works on the live site, on the pages of all 5 sections.
- [ ] Every section is read exactly, checked against its real pages.
- [ ] A doctor, pharmacist, nurse or technician sees only what concerns them, and what is still open comes first.
- [ ] Anyone can install it from GitHub in one click and receive updates.
- [x] Past years removed from the site are still in the statistics, thanks to the snapshot (contests and exams).

## ✅ To Do

### Now
- [ ] **T048** — January refresh of the built-in data: export the contests from the browser, add the new ones to the archive, read their notices and results, then `node snapshot/embed.js` and a new version; the first step needs the owner's browser, and a reminder with the steps opens in `msps-data` in January — on 1 January 2026 counts as complete even if its last contests are missing · `(chat, CONTEXT §6, §7)`
- [ ] **T036** — Refresh the exam dates in `EAP_NOTICES` when a new promotion exam appears — read by eye in the notice · `(chat)`

### Next
- [ ] **T049** — Doctors' grades: the page in the wiki (`msps-data`, T079 there). The choice of grade in the script is done · `(#3)`
- [ ] **T006** — Compare the 11 other region pages with their source — they are read without failure on the live site, but only Dakhla was checked line by line · `(chat, CONTEXT §6)`
- [ ] **T031** — Refresh the closing dates when new contests appear — they are written in the script and only cover contests known on 2026-12-26 · `(chat)`
- [ ] **T034** — Follow the move from the DRH site to the regional health groups: find the missing GST websites, add each new group when it starts · `(#5, #7)`

### Later
- [ ] **T052** — Essential texts for technicians, and for administrators, engineers and architects: choose them from the wiki, then add them to `ESSENTIALS` and to the wiki's page. Until then these professions see the common texts · `(chat)`
- [ ] **T053** — The "Guide" tab follows the chosen profession: a doctor's, a nurse's, a technician's, an administrator's · start when: the owner likes the list by profession of v3.13.0 · `(chat)`
- [ ] **T040** — Past years of mutations and management posts from the snapshot — it counts announcements there, not posts · start when: the archive has the post counts · `(chat)`
- [ ] **T025** — Read `Concours_Ex_D` instead of 13 pages for the current contests — fewer requests on a fragile server · start when: T001 shows it lists the same contests · `(chat)`
- [ ] **T035** — Read the GST pages inside the panel, next to the DRH rows — needs a new browser permission and one reader per website · start when: several GST publish mostly on their own site · `(#5)`
- [ ] **T007** — Add the medical council (`cnom.ma`) to the useful websites — its hosting was suspended on 2026-12-26 · start when: the site works again · `(chat, 4f3ad05)`

## ✔️ Done (latest 10)
- [x] **T054** — 🔄 "Actualiser les annonces", 🔼 "Mettre à jour le script" and ✕ "Fermer" on the title line of every tab, name on hover · v3.14.0 `(chat)`
- [x] **T051** — List of essential texts in the "Liens" tab, by profession, simple names in French and Arabic, same as the wiki's page · v3.13.0 `(chat)`
- [x] **T050** — Any AI assistant can take over: `AGENTS.md`, and a January reminder that needs no AI · `(chat)`
- [x] **T047** — v3.12.0 confirmed on the live site: the baseline to come back to when something breaks · `(8951865)` `(chat)`
- [x] **T002** — Each version gets its tag and its release by itself, since v3.11.0 · `(bd50587)` `(chat)`
- [x] **T046** — The 98 older contests of 2022 to 2024 checked in their notices, complete years from 2023 · v3.12.0 `(chat)`
- [x] **T045** — Finished years never lose posts, and promotions by selection per year and grade · v3.11.0 `(chat)`
- [x] **T037** — Administrative and technical contests: checked posts, invited and admitted · v3.11.0 `(chat)`
- [x] **T044** — Update button in the panel, next to "Fermer" · v3.10.0 `(chat)`
- [x] **T043** — Posts per year on every page of the site, and the version next to the name · v3.9.0 `(chat)`

## ❌ Won't Do
- **T018, T019, T022, T023** — Copying documents, saving missing pages, OCR and its database: moved to the private repo `drh-sante-docs`, as D001 to D008.
- **T020** — Public search page: the archive is private because it holds lists of people.
- **T021** — Private place for the lists: settled, it is `drh-sante-docs`.
- **T024** — Opening the archived copy from the script: visitors can't read a private repo. T028 covers the figures.

## ❓ Questions for me
- At the end of a year, "Rapport" already counts that year in the average and "Statistiques" waits for 1 January, so they show different averages for a few days. Which rule do you want in both?
- Contests count by exam date, exams by publication date. Should contests also use the publication date? It would move all the January 2027 contests into 2026.
- Should the button also appear on other websites? It would need an extra permission in the browser.
- After you asked how to improve the script, two ideas were offered and never answered: a deadline calendar, news from the home page. Keep any?
- Which license? Without one, nobody else may legally reuse the code.

---

## Update Protocol (Verbatim)
> **For the AI Assistant:** when asked to "Update TRAJECTORY.md":
> 1. Re-run Phase 0: the existing file, this conversation, all GitHub issues, CHANGELOG, git log since the last sync, TODO comments.
> 2. New requests or issues → new items with the next free ID (`T` + number). IDs never change and are never reused.
> 3. Finished items → tick them and move them to **Done** with the commit or PR. Keep only the latest 10 there; older ones are already in CHANGELOG.
> 4. An issue closed as not planned, or an item I rejected → move it to **Won't Do** with the reason.
> 5. Re-order **Next** by value to me ÷ effort, and say in one line what moved and why.
> 6. Rewrite the **Final Goal** only if my requests changed the direction. Then say what changed.
> 7. Refresh the `_Last synced_` line.
