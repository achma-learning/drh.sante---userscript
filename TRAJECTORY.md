# TRAJECTORY
_Last synced: 2026-12-26 @ 34fa186 · built from: my requests (chat) + GitHub issues (none exist yet)_

## 🎯 Final Goal
An "intelligence button for health professionals" on the Ministry of Health's HR site: a guide buddy that knows the current open contests for my profession, gives quick access to the relevant websites, and shows statistics like a statistics professor would, but easy to read. It covers contests, exams, mutations, promotions and management posts, for the central administration and the 12 regions.

**Done when:**
- [ ] The button works on the live site, on the pages of all 5 sections.
- [ ] Every section is read exactly, checked against its real pages.
- [ ] A doctor, pharmacist, nurse or technician sees only what concerns them, and what is still open comes first.
- [ ] Anyone can install it from GitHub in one click and receive updates.

## ✅ To Do

### Now
- [ ] **T001** — Try v3.0.0 on the live site — so far it has only run on saved pages · `(CONTEXT §7)`
- [ ] **T002** — Put v3.0.0 on `main` and tag it — the install link and updates read from `main` · `(chat)`
- [ ] **T003** — Read "Avancement au choix" (`AAC_D`) on its real page — its columns are guessed; needs the page source · `(chat)`

### Next
- [ ] **T004** — Check the exam history pages `EAP_D_Paramedical` and `EAP_D_D` — nurses and technicians depend on them · `(chat, CONTEXT §6)`
- [ ] **T005** — Check `MA_D_Medical`, `MA_D_Paramedical`, `MA_D_Admin` and `MA_Details` — mutation statistics need the older years · `(chat, CONTEXT §6)`
- [ ] **T006** — Check the 11 region pages never seen — only Dakhla was compared with its source · `(chat, CONTEXT §6)`

### Later
- [ ] **T007** — Add the medical council (`cnom.ma`) to the useful websites — its hosting was suspended on 2026-12-26 · start when: the site works again · `(chat, 4f3ad05)`

## ✔️ Done (latest 10)
- [x] **T017** — Follow the Médical / Paramédical / Administratif buttons and list every related page · `(4f3ad05)`
- [x] **T016** — Intelligence button: current open contests and quick access to relevant websites · `(4f3ad05)`
- [x] **T015** — Postes de responsabilité (`AC_D`) · `(4f3ad05)`
- [x] **T014** — Mutation (`MA_D`) · `(4f3ad05)`
- [x] **T013** — Examens d'aptitude professionnelle (`EAP_D`, medical history) · `(4f3ad05)`
- [x] **T012** — Profession setting: doctor, pharmacist, technician… · `(4f3ad05)`
- [x] **T011** — Statistics like a statistics professor, easy to read · `(4f3ad05)`
- [x] **T010** — Central and regional views, with the 12 regions · `(4f3ad05)`
- [x] **T009** — A page to try the script without installing it · `(ded5e6a)`
- [x] **T008** — Posts per specialty, still open, average per year, and a guide · `(4f3ad05)`

## ❌ Won't Do
_Nothing rejected so far._

## ❓ Questions for me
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
