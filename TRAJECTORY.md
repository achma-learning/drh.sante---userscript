# TRAJECTORY
_Last synced: 2026-12-26 @ 386c913 · built from: my requests (chat) + GitHub issues #3 and #5_

## 🎯 Final Goal
An "intelligence button for health professionals" on the Ministry of Health's HR site: a guide buddy that knows the current open contests for my profession, gives quick access to the relevant websites, and shows statistics like a statistics professor would, but easy to read. It covers contests, exams, mutations, promotions and management posts, for the central administration and the 12 regions. It shows current and past years, fed by a snapshot without names that comes from the private archive (`drh-sante-docs`).

**Done when:**
- [ ] The button works on the live site, on the pages of all 5 sections.
- [ ] Every section is read exactly, checked against its real pages.
- [ ] A doctor, pharmacist, nurse or technician sees only what concerns them, and what is still open comes first.
- [ ] Anyone can install it from GitHub in one click and receive updates.
- [ ] Past years removed from the site are still in the statistics, thanks to the snapshot.

## ✅ To Do

### Now
- [ ] **T001** — Try the script on the live site — so far it has only run on saved pages; the Guide tab has a diagnostic to copy · `(CONTEXT §7)`

### Next
- [ ] **T006** — Check the 11 region pages never seen — only Dakhla was compared with its source; the pages come from the private archive · `(chat, CONTEXT §6)`
- [ ] **T031** — Refresh the closing dates when new contests appear — they are written in the script and only cover contests known on 2026-12-26 · `(chat)`
- [ ] **T034** — Follow the move from the DRH site to the regional health groups: find the missing GST websites, add each new group when it starts · `(#5)`
- [ ] **T002** — Tag the versions — `main` has the script, but there is no tag to go back to · `(chat)`

### Later
- [ ] **T028** — Let the script use `snapshot/` for the years the site no longer shows — old rows disappear from the site · start when: T001 is done · `(chat)`
- [ ] **T029** — Show real closing dates and posts per place, read by OCR in the private archive — the site never shows them · start when: the archive has checked facts for one full section · `(chat)`
- [ ] **T025** — Read `Concours_Ex_D` instead of 13 pages for the current contests — fewer requests on a fragile server · start when: T001 shows it lists the same contests · `(chat)`
- [ ] **T035** — Read the GST pages inside the panel, next to the DRH rows — needs a new browser permission and one reader per website · start when: several GST publish mostly on their own site · `(#5)`
- [ ] **T007** — Add the medical council (`cnom.ma`) to the useful websites — its hosting was suspended on 2026-12-26 · start when: the site works again · `(chat, 4f3ad05)`

## ✔️ Done (latest 10)
- [x] **T033** — The 12 regional health groups (GST) with their links · v3.3.0
- [x] **T032** — Choose the current grade, with its step n/total, and see what leads to the next one · v3.3.0 `(#3)`
- [x] **T030** — Real closing dates and ready-made searches from emploi-public.ma, and a note on regional health groups (GST) · v3.2.0
- [x] **T026** — Choose specific regions and see only their data · `(50616dc)`
- [x] **T027** — Keep a dated backup of the site's data; moved to the private repo, with a snapshot without names here · `(07ce068)`
- [x] **T005** — Mutation history: `MA_D_Medical`, `MA_D_Paramedical`, `MA_D_Admin` and `MA_Details` read correctly from real copies · `(07ce068)`
- [x] **T004** — Exam history: `EAP_D_Paramedical` and `EAP_D_D` read correctly from real copies · `(07ce068)`
- [x] **T003** — "Avancement au choix" (`AAC_D`) read correctly from its real copy · `(07ce068)`
- [x] **T017** — Follow the Médical / Paramédical / Administratif buttons and list every related page · `(4f3ad05)`
- [x] **T016** — Intelligence button: current open contests and quick access to relevant websites · `(4f3ad05)`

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
