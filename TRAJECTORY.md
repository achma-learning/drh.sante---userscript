# TRAJECTORY
_Last synced: 2026-12-27 @ d5ea738 · built from: my requests (chat) + GitHub issues #3 and #5_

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
- [ ] **T036** — Refresh the exam dates in `EAP_NOTICES` when a new promotion exam appears — read by eye in the notice · `(chat)`

### Next
- [ ] **T006** — Check the 11 region pages never seen — only Dakhla was compared with its source; the pages come from the private archive · `(chat, CONTEXT §6)`
- [ ] **T031** — Refresh the closing dates when new contests appear — they are written in the script and only cover contests known on 2026-12-26 · `(chat)`
- [ ] **T034** — Follow the move from the DRH site to the regional health groups: find the missing GST websites, add each new group when it starts · `(#5)`
- [ ] **T002** — Tag the versions — `main` has the script, but there is no tag to go back to · `(chat)`

### Later
- [ ] **T037** — Show the exam and contest facts for administrative staff: the script is ready, only the data is missing · start when: I ask, and the archive exports them (D019) · `(chat)`
- [ ] **T042** — Settle the four medical contests of October 2022: cancelled or not? Then delete `DOUBTS` or keep them out for good · start when: their notices are read in the archive · `(chat)`
- [ ] **T040** — Past years of mutations, promotions and management posts from the snapshot — it counts announcements there, not posts · start when: the archive has the post counts · `(chat)`
- [ ] **T025** — Read `Concours_Ex_D` instead of 13 pages for the current contests — fewer requests on a fragile server · start when: T001 shows it lists the same contests · `(chat)`
- [ ] **T035** — Read the GST pages inside the panel, next to the DRH rows — needs a new browser permission and one reader per website · start when: several GST publish mostly on their own site · `(#5)`
- [ ] **T007** — Add the medical council (`cnom.ma`) to the useful websites — its hosting was suspended on 2026-12-26 · start when: the site works again · `(chat, 4f3ad05)`

## ✔️ Done (latest 10)
- [x] **T041** — Nurses and technicians: checked posts, invited, admitted and closing dates, by year, grade and region · v3.7.0
- [x] **T039** — "Postes par an" and every statistic use the checked notices first, and say where the numbers come from · v3.6.0
- [x] **T028** — Past contests and exams the site no longer shows come from `snapshot/` · v3.6.0
- [x] **T038** — Medical contests by year, region and profession: posts, invited per post, admitted; December 2022 corrected · v3.5.0
- [x] **T029** — Real closing dates, posts and admitted per medical exam, from the checked facts of the archive · v3.4.0
- [x] **T001** — The script works on the live site: 17 pages read, no failure · v3.3.0
- [x] **T033** — The 12 regional health groups (GST) with their links · v3.3.0
- [x] **T032** — Choose the current grade, with its step n/total, and see what leads to the next one · v3.3.0 `(#3)`
- [x] **T030** — Real closing dates and ready-made searches from emploi-public.ma, and a note on regional health groups (GST) · v3.2.0
- [x] **T026** — Choose specific regions and see only their data · `(50616dc)`

## ❌ Won't Do
- **T018, T019, T022, T023** — Copying documents, saving missing pages, OCR and its database: moved to the private repo `drh-sante-docs`, as D001 to D008.
- **T020** — Public search page: the archive is private because it holds lists of people.
- **T021** — Private place for the lists: settled, it is `drh-sante-docs`.
- **T024** — Opening the archived copy from the script: visitors can't read a private repo. T028 covers the figures.

## ❓ Questions for me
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
