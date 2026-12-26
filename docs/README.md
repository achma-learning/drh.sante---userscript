# docs/ — the archive

Copies of what the Ministry's HR site (`drh.sante.gov.ma`) publishes about contests, promotion exams, transfers, promotions and management posts, so that nothing is lost when the site removes a page or a link breaks. [`index.html`](../index.html) at the root makes it searchable.

| Folder | What it holds |
|---|---|
| `data/` | The lists, all days together: `annonces.csv` (announcements), `documents.csv` (every linked document and where its copy goes), `fichiers.csv` (state of each copy: that is also the list of broken links) |
| `snapshots/<date>/` | What the site showed that day: the pages, the lists, and [`STATS.md`](./snapshots/2026-12-26/STATS.md). Never edited afterwards |
| `concours/` `examens/` `mutations/` `avancement/` `postes-de-responsabilite/` | The copied documents: `<family>/<staff group>/<year>/<announcement>/<kind>.pdf` |

## Rules

- **Originals only**, byte for byte. The path comes from `documents.csv`, column `fichier`, and never changes once set.
- **No lists of people here.** This repository is public. Documents marked `oui ou possible` in the column `noms` (candidate lists, results) are listed with their official address, not copied here.
- A document that disappears from the site stays in `data/`, with the last day it was seen (`dernier_releve`).

## Add a day

The site only answers from a Moroccan connection.

1. Save the pages of the site, signed out, as `.html` files in a folder outside the repository.
2. `node tools/snapshot.js import <folder> <YYYY-MM-DD>` then `node tools/snapshot.js build <YYYY-MM-DD>`
3. `node tools/backup.js` copies the new documents. It resumes where it stopped.
