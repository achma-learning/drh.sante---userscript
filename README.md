# DRH Santé Assistant

> A button for the HR site of Morocco's Ministry of Health that tells you which contests are still open for your profession, and how many posts usually come up.

**Quick start:** 1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) · 2. [Install the script](https://github.com/achma-learning/drh.sante---userscript/raw/main/drh-concours-stats.user.js) · 3. Open [drh.sante.gov.ma](https://drh.sante.gov.ma/Pages/Accueil.aspx) and click "Assistant DRH", bottom right.

![The panel for a doctor: two exams to check now on the left, exam statistics on the right](./assets/preview.png)

_The panel on sample pages saved on 26 December 2026. The interface is in French, like the site._

## What it is

The official site announces contests, promotion exams, transfers and management posts on about 70 separate pages, and its tables never show when applications close. This userscript reads those pages for you and sorts them for your profession: doctor, pharmacist, nurse or health technician, technician, dentist, administrative staff.

It runs in your browser, on that site only. It has no account, no server and no dependency, and it sends nothing anywhere. Your profession, grade and regions stay in your browser.

[`snapshot/`](./snapshot/STATS.md) keeps the figures the site showed on 26 December 2026: 970 announcements (98 older ones added on 30 December), the posts per year, and the checked results of the medical, paramedical and administrative contests, and the promotions per year, without any name. Old pages disappear, so this is the memory.

It is an independent project, not an official ministry tool. **Only the official notice is authoritative.**

## Install & run

It is a userscript, a small script that a browser extension runs on one site.

1. Add [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) to your browser.
2. Open [the install link](https://github.com/achma-learning/drh.sante---userscript/raw/main/drh-concours-stats.user.js) and accept. Each version, with its file and its changes, is also on the [Releases](https://github.com/achma-learning/drh.sante---userscript/releases) page.
3. If you had version 2 or older, delete it in the extension. The script was renamed, so the old copy stays beside the new one.

To try it without installing anything, run the offline demo:

```bash
git clone https://github.com/achma-learning/drh.sante---userscript
```

```bash
cd drh.sante---userscript && sh demo/build.sh && python3 -m http.server -d demo/dist 8765
```

Then open http://127.0.0.1:8765.

To run the tests, you need Node 22 and Playwright with Chromium:

```bash
node --test test/*.test.js
```

## Usage

Say you are a doctor. Click "Assistant DRH", choose "Médecin", and wait while it reads 17 pages. On 26 December 2026 the first lines were:

```text
2 annonces à vérifier pour « Médecin », 1 225 postes.
La plus proche : Médecin hors grade, épreuve le 10/01/2027, dans 15 jours.
Dépôt clos, épreuve à venir : 1 annonce, 74 postes.
```

So two exams need a quick look at their notice, and one contest no longer takes applications, because its candidate list is already out.

"Grade" asks for your current grade and shows its place in your staff group, such as "étape 2/4". The panel then keeps the exams for the next grade, because the site lists each exam under the grade it leads to. It always says how many notices it left out.

"Régions", next to your profession, keeps only the regions you tick. National exams and transfers always stay.

The other tabs:

- **Statistiques** — posts per year for contests and promotion exams, for your profession and regions, and the people promoted by selection each year. On every page of the site.
- **Rapport** — posts per year and per grade, a typical year, a trend when there is one, and how far to trust the numbers. Only on contest, exam, transfer, promotion and management pages.
- **Données** — every row it read, with an Excel export.
- **Liens** — the pages for your staff group, and official websites worth knowing.
- **Guide** — what each status means and what to do next.

The site doesn't publish closing dates. For the ministry's coming contests, the script carries the real ones, copied from [emploi-public.ma](https://www.emploi-public.ma/fr/concours-liste) on 26 December 2026, and shows "Dépôt ouvert" with the last day. For the doctors', pharmacists' and dentists' exams of 10 January 2027, it carries the date written in the notice. For everything else it estimates: "À vérifier vite" means the exam is 38 days away or less, so applications may already be closed.

The regional health groups (GST) and university hospitals run contests that are not on the DRH site. They also hold their own promotion exams. The "Liens" tab lists the 12 regions with the address where each one publishes today, and ready-made searches on emploi-public.ma.

## What's new

**v3.15.0** — the 🔄 button at the top is larger and framed in blue.

**v3.14.0** — small buttons at the top, on every tab, named when you point at them: 🔄 "Actualiser les annonces" reads the DRH site again, 🔼 "Mettre à jour le script" installs the latest version of this tool, ✕ closes.

**v3.13.0** — "L'essentiel à connaître": the basic texts of your profession, with simple names in French and Arabic, in the "Liens" tab. A doctor sees the doctor's texts, a nurse the nurse's. They open in the [wiki](https://achma-learning.github.io/msps-data/essentiel/).

**v3.12.0** — the totals of 2022 to 2024 are complete: 98 older contests (1,467 posts) that the site hides behind its "next" screens are in the script, each read in its official notice. Doctors, pharmacists and dentists: 1,250 posts in 2023 instead of 935, and 791 in 2024 instead of 682.

**v3.11.0** — administrative and technical contests are checked too (259 contests), "Statistiques" shows the promotions by selection per year, and the total of a finished year can no longer go down, even when the site removes its old rows.

**v3.10.0** — a "Mettre à jour" button, next to "Fermer", opens the latest version in your browser extension.

**v3.9.0** — a "Statistiques" tab on every page of the site shows the posts per year, and the version is written next to the name.

**v3.8.1** — a contest of the national list is no longer counted a second time under L'Oriental.

**v3.8.0** — 203 medical contests, January 2023 to January 2027, are now checked in the official notices, lists and results, instead of 108. 52 posts that the site leaves out are counted. Older contests of five regions are not in the archive yet: they show as "Site seul".

**v3.7.0** — nurses and health technicians now have the same checked numbers as doctors: posts, people invited, people admitted and closing dates, for 88 contests and every promotion exam since 2019.

**v3.6.0** — "Postes par an" and every total now use the numbers checked in the official notices, and the report says when a figure comes from the site alone.

**v3.5.0** — for doctors, pharmacists and dentists: posts, people invited per post and people admitted in 106 contests, by year, region and profession.

**v3.4.0** — for doctors, pharmacists and dentists: how many people were admitted for how many posts, exam by exam since December 2020, with the real closing dates.

[Full changelog →](./CHANGELOG.md)

Version 3.3.0 read the live site without a failure on 26 December 2026. If a page shows "Aucun tableau reconnu", or something is missing, use "Copier le diagnostic" (Guide tab) and [open an issue](https://github.com/achma-learning/drh.sante---userscript/issues).

## Why I built this

I wanted to see the number of posts per specialty, what is still open, and the average per year. The site has all of it, scattered over pages built in 2013, and shows none of it at a glance.

## License

_No license chosen yet._

## See also

- [`AGENTS.md`](./AGENTS.md) — the rules for AI assistants
- [Map of the four repositories](https://github.com/achma-learning/msps-data/blob/main/REPOSITORIES.md) — what each one is for
- [`CONTEXT.md`](./CONTEXT.md) — for AI assistants joining the project
- [`CHANGELOG.md`](./CHANGELOG.md) — what shipped when
- [`TRAJECTORY.md`](./TRAJECTORY.md) — the final goal and the to-do list
- [`RESCUE.md`](./RESCUE.md) — it worked before, now it doesn't
