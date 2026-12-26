# TRAJECTORY
_Last synced: 2026-12-26 @ 50616dc · built from: my requests (chat) + GitHub issues (none exist yet)_

## 🎯 Final Goal
An "intelligence button for health professionals" on the Ministry of Health's HR site: a guide buddy that knows the current open contests for my profession, gives quick access to the relevant websites, and shows statistics like a statistics professor would, but easy to read. It covers contests, exams, mutations, promotions and management posts, for the central administration and the 12 regions. Beside it, an archive keeps what the site published, documents included, and later turns them into a database.

**Done when:**
- [ ] The button works on the live site, on the pages of all 5 sections.
- [ ] Every section is read exactly, checked against its real pages.
- [ ] A doctor, pharmacist, nurse or technician sees only what concerns them, and what is still open comes first.
- [ ] Anyone can install it from GitHub in one click and receive updates.
- [ ] Every notice still online is copied, and anyone can search the archive.
- [ ] The documents, in Arabic and French, are readable as data, for current and past years.

## ✅ To Do

### Now
- [ ] **T001** — Try the script on the live site — so far it has only run on saved pages; the Guide tab has a diagnostic to copy · `(CONTEXT §7)`
- [ ] **T018** — Copy the 512 documents without names into `docs/` from a computer in Morocco — links are already breaking, so this cannot wait · `(chat)`
- [ ] **T019** — Save the missing pages: the end of 9 cut lists and the 11 region pages — old years are the first to disappear · `(chat, docs/snapshots/2026-12-26/STATS.md)`

### Next
- [ ] **T020** — Turn on GitHub Pages for the search page — the archive is only useful if people can open it · `(chat)`
- [ ] **T021** — Choose a private place for the 1,870 candidate lists and results — they hold names, so they stay out of this public repo · `(chat)`
- [ ] **T006** — Check the 11 region pages never seen — only Dakhla was compared with its source; done together with T019 · `(chat, CONTEXT §6)`
- [ ] **T002** — Tag the versions — `main` has the script, but there is no tag to go back to · `(chat)`

### Later
- [ ] **T022** — OCR the documents, mainly Arabic and French, into a database: conditions, closing dates, posts per hospital, for current and past years · start when: T018 is done · `(chat)`
- [ ] **T023** — Statistics per year from that database, current and old — the site alone only shows the last rows · start when: T022 has read one full section · `(chat)`
- [ ] **T024** — Let the script open the archived copy when an official link is broken, and add the years the site no longer shows — idea taken from the author's thesis script · start when: T018 is done · `(chat)`
- [ ] **T025** — Read `Concours_Ex_D` instead of 13 pages for the current contests — fewer requests on a fragile server · start when: T001 shows it lists the same contests · `(docs/snapshots/2026-12-26)`
- [ ] **T007** — Add the medical council (`cnom.ma`) to the useful websites — its hosting was suspended on 2026-12-26 · start when: the site works again · `(chat, 4f3ad05)`

## ✔️ Done (latest 10)
- [x] **T026** — Choose specific regions and see only their data · `(50616dc)`
- [x] **T027** — Keep a dated backup of the site's data in the repo, organised by family · `(07ce068)`
- [x] **T005** — Mutation history: `MA_D_Medical`, `MA_D_Paramedical`, `MA_D_Admin` and `MA_Details` read correctly from real copies · `(07ce068)`
- [x] **T004** — Exam history: `EAP_D_Paramedical` and `EAP_D_D` read correctly from real copies · `(07ce068)`
- [x] **T003** — "Avancement au choix" (`AAC_D`) read correctly from its real copy · `(07ce068)`
- [x] **T017** — Follow the Médical / Paramédical / Administratif buttons and list every related page · `(4f3ad05)`
- [x] **T016** — Intelligence button: current open contests and quick access to relevant websites · `(4f3ad05)`
- [x] **T015** — Postes de responsabilité (`AC_D`) · `(4f3ad05)`
- [x] **T014** — Mutation (`MA_D`) · `(4f3ad05)`
- [x] **T013** — Examens d'aptitude professionnelle (`EAP_D`, medical history) · `(4f3ad05)`

## ❌ Won't Do
_Nothing rejected so far._

## ❓ Questions for me
- Which broken link did you mean? Your message ended at "like this one :". It would show how links break.
- Contests count by exam date, exams by publication date. Should contests also use the publication date? It would move all the January 2027 contests into 2026.
- Should the button also appear on other websites? It would need an extra permission in the browser.
- After you asked how to improve the script, three ideas were offered and never answered: exact closing dates from emploi-public.ma, a deadline calendar, news from the home page. Keep any?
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
