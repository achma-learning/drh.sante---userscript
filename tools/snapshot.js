// Instantané du site : transforme des pages enregistrées en données lisibles, avec le lecteur du script lui-même.
//   node tools/snapshot.js import <dossier de pages .html> <AAAA-MM-JJ>   → allège les pages et les range dans docs/snapshots/<date>/pages
//   node tools/snapshot.js build <AAAA-MM-JJ>                             → annonces.csv, documents.csv, STATS.md de ce jour,
//                                                                          puis les mêmes listes tous jours réunis dans docs/data/
// Un instantané passé n'est jamais refait à partir du site : il garde ce que le ministère a pu retirer depuis.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SCRIPT = path.join(__dirname, '../drh-concours-stats.user.js');
const DOCS = path.join(__dirname, '../docs');
const DATA = path.join(DOCS, 'data');
const DAYS = path.join(DOCS, 'snapshots');
const SITE = 'https://drh.sante.gov.ma/Pages/';

/** Une page vide à l'adresse du site, avec `Core` (lecture et calculs du script) chargé dedans. */
async function open() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<p></p>' }));
  await page.goto(`${SITE}x.aspx`);
  const src = fs.readFileSync(SCRIPT, 'utf8');
  await page.evaluate((s) => (0, eval)(`${s}\nwindow.Core = Core;`), src.slice(0, src.lastIndexOf("if (typeof document === 'undefined')")));
  return { browser, page };
}

/** Retire scripts, menus, jetons et mise en forme. Ce qui sert à lire la page reste : titres, tableaux, liens, images. */
function slim(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const address = doc.querySelector('meta[name="page"]')?.content
    || (html.match(/serverRequestPath"?:\s*"([^"]+)"/) || [])[1]?.replace(/\\u002f/gi, '/');
  const title = doc.title.trim();
  const paged = /reconstruite/.test(title) ? 'inconnue' : Core.isPaged(doc) && Core.nextScreen(doc) ? 'oui' : 'non';
  doc.querySelectorAll('script,style,link,meta,noscript,iframe,object,input,select,button,svg,nav,.menuside,[id*="QuickLaunch"],[id*="TopNav"]').forEach((x) => x.remove());
  const keep = ['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'class', 'id'];
  const box = [...doc.querySelectorAll('table')].filter((t) => !t.querySelector('table') && t.querySelector('a[href]') && t.rows.length > 1);
  if (!box.length) return { address, title, paged, html: null };
  let root = box[0]; // le plus petit bloc qui contient tous les tableaux de données et leurs titres
  while (root.parentElement && !(box.every((t) => root.contains(t)) && root.querySelector('h1,h2,h3,h4,h5,h6') && root.tagName !== 'TD')) root = root.parentElement;
  root.querySelectorAll('*').forEach((x) => [...x.attributes].forEach((a) => {
    if (!keep.includes(a.name) || (a.name === 'class' && !/paging/i.test(a.value)) || (a.name === 'id' && !/paging/i.test(a.value))) x.removeAttribute(a.name);
  }));
  return { address, title, paged, html: root.outerHTML.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n') };
}

const wrap = (address, title, paged, date, body) => `<!DOCTYPE html>
<!-- Page publique de drh.sante.gov.ma relevée le ${date}, allégée : tableaux, titres et liens seulement. -->
<html><head><meta charset="utf-8"><meta name="page" content="${address}"><meta name="suite" content="${paged}"><title>${title}</title></head><body>
${body}
</body></html>
`;

async function importPages(from, date) {
  const out = path.join(DAYS, date, 'pages');
  fs.mkdirSync(out, { recursive: true });
  const { browser, page } = await open();
  const seen = new Map();
  for (const file of fs.readdirSync(from).filter((f) => f.endsWith('.html')).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }))) {
    const raw = fs.readFileSync(path.join(from, file), 'utf8');
    const s = await page.evaluate(slim, raw);
    const name = decodeURIComponent((s.address || '').split('/Pages/')[1] || (s.address || '').split('/pages/')[1] || '').replace(/\.aspx$/i, '');
    const lines = (h) => page.evaluate(({ h, u }) => { const p = Core.profileOf(u); return p ? JSON.stringify(Core.parseDoc(new DOMParser().parseFromString(h, 'text/html'), u)) : '[]'; }, { h, u: `${SITE}${name}.aspx` });
    const rows = await lines(raw);
    if (rows === '[]' || !s.html) { console.log(`ignorée   ${file} (${s.title || 'sans titre'}, aucune annonce)`); continue; }
    if ((seen.get(name) || []).includes(rows)) { console.log(`en double ${file}`); continue; }
    const html = wrap(`/Pages/${name}.aspx`, s.title, s.paged, date, s.html);
    if ((await lines(html)) !== rows) throw new Error(`${file} : la page allégée ne se lit pas comme l'original`);
    seen.set(name, [...(seen.get(name) || []), rows]);
    const n = seen.get(name).length;
    fs.writeFileSync(path.join(out, `${name.replace('/', '.')}${n > 1 ? `.${n}` : ''}.html`), html);
    console.log(`gardée    ${file} → ${name}${n > 1 ? `.${n}` : ''} (${JSON.parse(rows).length} annonces, ${Math.round(html.length / 1024)} Ko)`);
  }
  await browser.close();
}

/** Lit toutes les pages d'un jour. Exécuté dans le navigateur. */
function readDay({ pages, date }) {
  // Ce que contient un document, d'après sa colonne, son texte et son nom de fichier.
  const kindOf = (text) => {
    const t = Core.norm(text);
    if (/formulaire|demande de candidature/.test(t)) return 'formulaire';
    if (/planning|calendrier/.test(t)) return 'calendrier';
    if (/postes? ouverts?|\bpo[- ]/.test(t)) return 'postes ouverts';
    if (/affectation|prise de service|resultat|retenu|liste d.?attente|admis|definiti|\bdef\b|rslt|satisfait|choix|cap\b/.test(t)) return 'résultat';
    if (/conv|candidat|liste?\b|list\b|participant|reclamation/.test(t)) return 'liste de candidats';
    if (/avis|circulaire|appel|منشور|اعلان|إعلان/.test(t)) return 'avis';
    return 'à vérifier';
  };
  const FAMILY = { concours: 'concours', eap: 'examens', mutation: 'mutations', avancement: 'avancement', responsabilite: 'postes-de-responsabilite' };
  // Peut contenir des noms de personnes. Le texte du lien ne suffit pas : sur le site, des liens « Formulaire » ou « Avis »
  // mènent à des résultats définitifs. On lit donc aussi le nom du fichier et la colonne, et le doute compte pour un oui.
  const PEOPLE = /conv|candidat(?!ure)|\blist|\blits\b|r[eé]?s?[lu]*s?lts?|resul|affect|prise|\bdef|definiti|retenu|admis|\bchoix|participant|reclam|\brec\b|attente|satisf|nomination|depots? (de|des) dossier|لائحة|لوائح|نتائج|نتيجة|المترشح|الناجح|المقبول|المنتقي|انتقاؤهم/;
  const SAFE = ['avis', 'formulaire', 'calendrier', 'postes ouverts'];
  const rows = [];
  const docs = new Map();
  const cut = [];
  for (const { name, html } of pages) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const url = `https://drh.sante.gov.ma${doc.querySelector('meta[name="page"]').content}`;
    if (doc.querySelector('meta[name="suite"]').content !== 'non') cut.push(name);
    const lines = [...doc.querySelectorAll('tr')].filter((tr) => !tr.querySelector('table'));
    // Marque chaque lien du numéro de sa ligne : on retrouve ainsi tous les documents d'une annonce.
    lines.forEach((tr, i) => tr.querySelectorAll('a[href]').forEach((a) => a.setAttribute('href', `${a.getAttribute('href').split('#')[0]}#ligne=${i}`)));
    for (const r of Core.parseDoc(doc, url)) {
      const i = r.href?.match(/#ligne=(\d+)$/)?.[1];
      for (const k of ['href', 'listHref']) r[k] = r[k]?.replace(/#ligne=\d+$/, '') || null;
      const head = i && [...lines[i].closest('table').rows[0].cells].map(Core.textOf);
      r.docs = !i ? [] : [...lines[i].querySelectorAll('a[href]')].map((a) => {
        const href = Core.safeUrl(a.getAttribute('href').replace(/#ligne=\d+$/, ''), url);
        const label = Core.textOf(a) || a.querySelector('img')?.alt.trim() || '';
        const column = head[a.closest('td,th')?.cellIndex] || '';
        const file = href ? Core.decode(href).split('?')[0].split('/').pop() : '';
        if (!href) return null;
        const kinds = [file, label, column].map(kindOf);
        const people = PEOPLE.test(Core.norm(`${file} ${label}`)) || !SAFE.includes(kindOf(column)) && !SAFE.includes(kindOf(label));
        const kind = kinds.slice(0, 2).find((k) => k === 'postes ouverts') || (people && kinds.find((k) => !SAFE.includes(k) && k !== 'à vérifier')) || kinds.find((k) => k !== 'à vérifier') || 'à vérifier';
        return { href, label, kind, names: people || !SAFE.includes(kind) ? 'oui ou possible' : 'non' };
      }).filter((d) => d && /\.(pdf|docx?|xlsx?|zip|rar|png|jpe?g)-?$/i.test(Core.decode(d.href).split('?')[0]));
      rows.push(r);
    }
  }
  // Même annonce sur plusieurs pages : dedupe() garde une ligne, on lui rend les documents de toutes.
  const id = (r) => [r.kind, r.session, r.publication, r.gradeKey, r.kind === 'concours' ? (r.region === Core.CENTRAL ? Core.NO_REGION : r.region) : r.title, r.posts].join('|');
  Core.setOrigins(rows, null);
  // Une page ne donne parfois pas le nombre de postes : même annonce que celle qui le donne ailleurs.
  const twin = (r) => rows.find((x) => x !== r && x.posts !== null && ['kind', 'session', 'publication', 'gradeKey', 'region'].every((k) => x[k] === r[k]));
  for (const r of rows) if (r.posts === null && Core.PROFILES.find((p) => p.id === r.kind).posts) r.posts = twin(r)?.posts ?? null;
  const files = new Map();
  for (const r of rows) files.set(id(r), [...(files.get(id(r)) || []), ...r.docs]);
  const kept = Core.dedupe(rows).sort((a, b) => a.kind.localeCompare(b.kind) || (b.session || '').localeCompare(a.session || '') || (b.publication || '').localeCompare(a.publication || '') || a.gradeLabel.localeCompare(b.gradeLabel) || (a.region || '').localeCompare(b.region || ''));
  const used = new Map();
  for (const r of kept) {
    const base = [r.kind, r.session || r.publication, r.gradeKey, r.kind === 'concours' ? r.region : r.corps || ''].map((x) => Core.norm(x || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).filter(Boolean).join('_');
    used.set(base, (used.get(base) || 0) + 1);
    r.id = base + (used.get(base) > 1 ? `_${used.get(base)}` : '');
    r.status = Core.STATUS[Core.statusOf(r, date)].label;
    for (const d of files.get(id(r)) || []) {
      const key = Core.decode(d.href).split('?')[0].toLowerCase();
      if (docs.has(key)) { docs.get(key).annonces.add(r.id); continue; }
      // Destination de la copie : famille / corps / année / annonce / nature. Le nom d'origine reste dans l'adresse.
      const corps = { Médical: 'medical', Paramédical: 'paramedical', 'Administratif et technique': 'administratif' }[r.corps];
      const dir = [FAMILY[r.kind], corps, (r.session || r.publication).slice(0, 4), r.id.replace(/^[a-z]+_/, '').slice(0, 90)].filter(Boolean).join('/');
      const nature = Core.norm(d.kind).replace(/[^a-z]+/g, '-');
      const n = [...docs.values()].filter((x) => x.dir === dir && x.kind === d.kind).length + 1;
      const ext = Core.decode(d.href).split('?')[0].match(/\.([a-z]+)-?$/i)[1].toLowerCase();
      docs.set(key, { ...d, dir, file: `${dir}/${nature}${n > 1 ? `-${n}` : ''}.${ext}`, annonces: new Set([r.id]), kindOfPage: r.kind });
    }
  }
  // Une liste découpée n'est entière que si son dernier écran connu n'a pas de suite.
  const base = (n) => n.replace(/\.\d+$/, '').replace(/_Ts$/, '');
  const screen = (n) => +(n.match(/\.(\d+)$/)?.[1] || 1);
  const last = new Map(pages.map((p) => p.name).sort((a, b) => screen(a) - screen(b)).map((n) => [n.replace(/\.\d+$/, ''), n]));
  const open = [...last.values()].filter((n) => cut.includes(n) && !(/_Ts/.test(n) && last.has(base(n))));
  const oldest = (n) => rows.filter((r) => r.page.endsWith(`/${n.replace(/\.\d+$/, '')}.aspx`)).map((r) => r.session || r.publication).sort()[0];

  /** Postes par an et par grade. Une liste coupée ou qui commence en cours d'année n'est sûre qu'à partir de l'année suivante. */
  const yearly = (kind) => {
    const mine = kept.filter((r) => r.kind === kind);
    const closed = Core.yearIsClosed(mine, date);
    const lastFull = +date.slice(0, 4) - (closed ? 0 : 1);
    return [...new Set(mine.map((r) => r.corps))].map((corps) => {
      const own = mine.filter((r) => r.corps === corps);
      const list = { Médical: 'Medical', Paramédical: 'Para', 'Administratif et technique': kind === 'eap' ? 'EAP_D_D' : 'Admin' }[corps];
      const page = [...last.values()].find((n) => Core.profileOf(`https://drh.sante.gov.ma/Pages/${n.replace(/\.\d+$/, '')}.aspx`)?.id === kind && (kind === 'eap' ? /^EAP_D_/ : /_D(\.\d+)?$/).test(n) && !/_Ts/.test(n) && n.includes(list) && n !== 'Concours_Ex_D');
      const first = Math.min(...own.filter((r) => !page || r.page.includes(`/${page.replace(/\.\d+$/, '')}.aspx`)).map(Core.yearOf));
      const from = first + (kind === 'concours' || open.includes(page) ? 1 : 0);
      const years = [...new Set(own.map(Core.yearOf))].sort();
      const full = years.filter((y) => y >= from && y <= lastFull);
      const line = (label, set) => {
        const by = Object.fromEntries(years.map((y) => [y, set.filter((r) => Core.yearOf(r) === y).reduce((a, r) => a + (r.posts || 0), 0)]));
        return { label, by, count: set.length, posts: set.reduce((a, r) => a + (r.posts || 0), 0), stats: Core.yearStats(full.map((y) => by[y])) };
      };
      const grades = [...new Set(own.map((r) => r.gradeKey))].map((g) => own.filter((r) => r.gradeKey === g));
      return { corps, years, full, total: line('Total', own), grades: grades.map((g) => line(g[0].gradeLabel, g)).sort((a, b) => b.posts - a.posts) };
    }).sort((a, b) => b.total.posts - a.total.posts);
  };
  const regions = {};
  for (const r of kept.filter((x) => x.kind === 'concours')) { const g = (regions[r.region] ||= {}); g[r.corps] = (g[r.corps] || 0) + (r.posts || 0); g.n = (g.n || 0) + 1; }
  return { rows: kept, docs: [...docs.values()].map((d) => ({ ...d, annonces: [...d.annonces] })), read: rows.length, open: open.map((n) => ({ page: n.replace(/\.\d+$/, ''), oldest: oldest(n) })),
    concours: yearly('concours'), eap: yearly('eap'), regions, live: Object.values(Core.STATUS).filter((x) => x.live).map((x) => x.label) };
}

const SECTIONS = { concours: 'Concours', eap: "Examens d'aptitude", mutation: 'Mutations', avancement: 'Avancement au choix', responsabilite: 'Postes de responsabilité' };
const csv = (lines) => `${lines.map((l) => l.map((v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // empêche un tableur d'exécuter une formule
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',')).join('\n')}\n`;

async function readPages(date) {
  const dir = path.join(DAYS, date, 'pages');
  const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.html')).sort().map((f) => ({ name: f.replace(/\.html$/, ''), html: fs.readFileSync(path.join(dir, f), 'utf8') }));
  const { browser, page } = await open();
  const day = await page.evaluate(readDay, { pages, date });
  await browser.close();
  return { ...day, pages: pages.length };
}

const tables = (day) => ({
  'annonces.csv': csv([['id', 'rubrique', 'corps', 'session', 'publication', 'grade', 'region', 'titre', 'postes', 'statut', 'documents', 'avis', 'page'],
    ...day.rows.map((r) => [r.id, SECTIONS[r.kind], r.corps, r.session, r.publication, r.gradeLabel, r.kind === 'concours' || r.kind === 'responsabilite' ? r.region : '', r.title, r.posts, r.status, day.docs.filter((d) => d.annonces.includes(r.id)).length, r.href, r.page.split('/Pages/')[1]])]),
  'documents.csv': csv([['annonces', 'rubrique', 'nature', 'noms', 'texte', 'adresse', 'fichier'],
    ...day.docs.map((d) => [d.annonces.join(' '), SECTIONS[d.kindOfPage], d.kind, d.names, d.label, d.href, d.file])]),
});

/** Lit un CSV produit ici (virgules, guillemets doublés). */
function parseCsv(text) {
  const lines = [[]];
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\n]*))(,|\n|$)/g)) {
    lines.at(-1).push(quoted === undefined ? plain : quoted.replace(/""/g, '"'));
    if (end !== ',') lines.push([]);
  }
  return lines.filter((l) => l.length > 1);
}

/** Tous les relevés réunis : une annonce ou un document retiré du site reste ici, avec le dernier jour où il a été vu. */
function allDays() {
  const days = fs.readdirSync(DAYS).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort();
  return Object.fromEntries([['annonces.csv', 0], ['documents.csv', 5]].map(([file, key]) => {
    let head;
    const all = new Map();
    for (const day of days) {
      const [first, ...lines] = parseCsv(fs.readFileSync(path.join(DAYS, day, file), 'utf8'));
      head = [...first, 'premier_releve', 'dernier_releve'];
      // La destination d'une copie ne change plus une fois fixée : le fichier est peut-être déjà enregistré.
      for (const l of lines) { const old = all.get(l[key]); all.set(l[key], [...l.slice(0, 6), old && key === 5 ? old[6] : l[6], ...l.slice(7), old ? old.at(-2) : day, day]); }
    }
    return [file, csv([head, ...all.values()])];
  }));
}

/** Résumé lisible, en anglais comme les autres documents du dépôt ; grades et statuts restent dans la langue du site. */
function statsPage(day, date) {
  const n = (v) => (v === null || v === undefined ? '—' : Math.round(v).toLocaleString('en-US'));
  const table = (head, body) => [`| ${head.join(' | ')} |`, `|${head.map((_, i) => (i ? '--:' : '---')).join('|')}|`, ...body.map((l) => `| ${l.join(' | ')} |`)].join('\n');
  const perYear = (sections) => sections.map((s) => `### ${s.corps}\n\n${table(['Grade', ...s.years.map((y) => (s.full.includes(y) ? y : `${y}*`)), 'Typical year'],
    [...s.grades, ...(s.grades.length > 1 ? [s.total] : [])].map((g) => [g.label, ...s.years.map((y) => n(g.by[y])), s.full.length >= 3 ? n(g.stats.median) : '—']))}`).join('\n\n');
  const live = day.rows.filter((r) => day.live.includes(r.status)).sort((a, b) => a.session.localeCompare(b.session));
  const kinds = (f) => day.docs.filter(f).length;
  return `# Statistics of ${date}

_Generated by \`tools/snapshot.js\` from the pages in \`pages/\`. Don't edit by hand._

- **${n(day.rows.length)}** announcements: ${Object.entries(SECTIONS).map(([k, v]) => `${v} ${n(day.rows.filter((r) => r.kind === k).length)}`).join(' · ')}
- **${n(day.docs.length)}** documents linked: ${n(kinds((d) => d.names === 'non'))} without names (notices, forms, calendars, open posts), ${n(kinds((d) => d.names !== 'non'))} that contain or may contain names (candidate lists, results)

## Possibly open on ${date}

${table(['Exam date', 'What', 'Grade', 'Where', 'Posts', 'Status'], live.map((r) => [r.session, SECTIONS[r.kind], r.gradeLabel, r.kind === 'concours' ? r.region : '', n(r.posts), r.status]))}

The site never shows closing dates: the status is an estimate, and only the notice is authoritative.

## Contests: posts per year

By exam date. \`*\` = the year may be incomplete, so it is left out of the typical year (the median of the complete years, from 3 years up).

${perYear(day.concours)}

## Promotion exams: posts per year

By publication date: a January exam belongs to the previous year's round.

${perYear(day.eap)}

## Contests by region

All years on the site together. The regions don't have the same history, so this is not a ranking.

${table(['Region', 'Contests', 'Médical', 'Paramédical', 'Administratif et technique'], Object.entries(day.regions).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, v.n, n(v['Médical'] || 0), n(v['Paramédical'] || 0), n(v['Administratif et technique'] || 0)]))}

## Not captured

These lists continue on a next screen that could not be read. Older announcements exist before these dates:

${day.open.map((x) => `- \`${x.page}\`: nothing before ${x.oldest}`).join('\n')}
`;
}

module.exports = { readPages, tables, statsPage, parseCsv, csv, allDays, DOCS, DATA, DAYS };
if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  const run = cmd === 'import' && b ? importPages(a, b) : cmd === 'build' && a ? readPages(a).then((day) => {
    for (const [f, text] of Object.entries({ ...tables(day), 'STATS.md': statsPage(day, a) })) fs.writeFileSync(path.join(DAYS, a, f), text);
    for (const [f, text] of Object.entries(allDays())) fs.writeFileSync(path.join(DATA, f), text);
    console.log(`${day.pages} pages, ${day.read} lignes lues, ${day.rows.length} annonces, ${day.docs.length} documents. Listes incomplètes : ${day.open.map((x) => x.page).join(', ') || 'aucune'}`);
  }) : Promise.reject(new Error('Usage : node tools/snapshot.js import <dossier> <AAAA-MM-JJ> | build <AAAA-MM-JJ>'));
  run.catch((e) => { console.error(e.message); process.exitCode = 1; });
}
