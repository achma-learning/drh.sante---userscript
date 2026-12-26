// L'archive (docs/), l'outil de relevé, l'outil de copie et la page d'accueil, sur le relevé réel du 26/12/2026.
const test = require('node:test');
const eq = require('node:assert').strict;
const fs = require('node:fs');
const os = require('node:os');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');
const { readPages, tables, statsPage, parseCsv, csv, allDays, DATA, DAYS } = require('../tools/snapshot.js');
const { backup } = require('../tools/backup.js');
const DAY = '2026-12-26';
const load = (f) => { const [h, ...l] = parseCsv(fs.readFileSync(f, 'utf8')); return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const serve = (handler) => new Promise((ok) => { const s = http.createServer(handler).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}` })); });

test('le relevé se refait à l’identique depuis ses pages', async () => {
  const day = await readPages(DAY);
  for (const [f, text] of Object.entries({ ...tables(day), 'STATS.md': statsPage(day, DAY) })) eq.equal(text, fs.readFileSync(path.join(DAYS, DAY, f), 'utf8'), f);
  for (const [f, text] of Object.entries(allDays())) eq.equal(text, fs.readFileSync(path.join(DATA, f), 'utf8'), f);
  eq.equal(day.rows.length, 583);
  eq.equal(day.docs.length, 2382);
});

test('totaux comptés à la main sur les pages', () => {
  const rows = load(path.join(DATA, 'annonces.csv'));
  const sum = (f) => rows.filter(f).reduce((a, r) => a + +r.postes, 0);
  eq.equal(sum((r) => r.rubrique.startsWith('Examens') && r.corps === 'Médical'), 11762);
  eq.equal(sum((r) => r.rubrique.startsWith('Examens') && r.corps === 'Paramédical'), 9057);
  eq.equal(sum((r) => r.region.startsWith('Dakhla') && r.rubrique === 'Concours'), 606);
  eq.equal(new Set(rows.map((r) => r.id)).size, rows.length);
});

test('chaque document a une destination unique et sûre, et une annonce connue', () => {
  const docs = load(path.join(DATA, 'documents.csv'));
  const ids = new Set(load(path.join(DATA, 'annonces.csv')).map((r) => r.id));
  eq.equal(new Set(docs.map((d) => d.fichier)).size, docs.length);
  for (const d of docs) {
    eq.match(d.fichier, /^(concours|examens|mutations|avancement|postes-de-responsabilite)(\/[a-z0-9][a-z0-9_-]*)+\.(pdf|docx?|xlsx?|zip|rar|png|jpe?g)$/);
    eq.ok(d.fichier.length < 140); // Windows limite la longueur des chemins
    eq.ok(d.annonces.split(' ').every((x) => ids.has(x)));
    // Le dépôt est public : aucun document qui annonce des personnes ne doit passer pour « sans noms ».
    const text = `${d.texte} ${decodeURIComponent(d.adresse.split('?')[0]).split('/').pop()}`;
    if (/r[ée]sul|r[a-z]?sl|affectation|convoqu|retenu|\bliste?\b|participants|candidats|لائحة|المترشحين/i.test(text)) eq.notEqual(d.noms, 'non', text);
  }
});

test('aucun jeton ni compte dans les pages enregistrées', () => {
  for (const f of fs.readdirSync(path.join(DAYS, DAY, 'pages'))) eq.doesNotMatch(fs.readFileSync(path.join(DAYS, DAY, 'pages', f), 'utf8'), /__VIEWSTATE|__REQUESTDIGEST|userLoginName|<script|<input/i, f);
});

test('copie : vrai document, page d’erreur, 404, reprise, et noms séparés', async () => {
  let hits = 0;
  const { s, url } = await serve((q, r) => { hits++; if (q.url === '/a.pdf') return r.end('%PDF-1.4 essai'); if (q.url === '/b.pdf') return r.end('<html>Erreur</html>'); r.writeHead(404); r.end(); });
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'copie-'));
  const list = path.join(out, 'liste.csv');
  const line = (noms, a, f) => ['x', 'Concours', 'avis', noms, '', `${url}/${a}`, f, DAY, DAY];
  fs.writeFileSync(list, csv([['annonces', 'rubrique', 'nature', 'noms', 'texte', 'adresse', 'fichier', 'premier_releve', 'dernier_releve'],
    line('non', 'a.pdf?csf=1', 'c/a.pdf'), line('non', 'b.pdf', 'c/b.pdf'), line('non', 'c.pdf', 'c/c.pdf'), line('oui ou possible', 'a.pdf', 'c/noms.pdf')]));
  eq.deepEqual(await backup({ out, list, pause: 0 }), { ok: 1, 'pas un document': 1, 'erreur 404': 1 });
  eq.equal(fs.readFileSync(path.join(out, 'c/a.pdf'), 'utf8'), '%PDF-1.4 essai');
  eq.ok(!fs.existsSync(path.join(out, 'c/b.pdf')) && !fs.existsSync(path.join(out, 'c/noms.pdf')));
  hits = 0;
  await backup({ out, list, pause: 0 });
  eq.equal(hits, 2); // le fichier déjà copié n'est pas redemandé
  const priv = path.join(out, 'prive');
  eq.deepEqual(await backup({ out: priv, list, names: true, pause: 0 }), { ok: 1 });
  eq.ok(fs.existsSync(path.join(priv, 'c/noms.pdf')));
  s.close();
});

test('page d’accueil : recherche, filtres, liens, mobile', async () => {
  const root = path.join(__dirname, '..');
  const notice = load(path.join(DATA, 'documents.csv')).find((d) => d.annonces.split(' ').some((x) => /^concours_2027-01-10_medecin1/.test(x)) && d.noms === 'non');
  const { s, url } = await serve((q, r) => {
    const f = path.join(root, q.url === '/' ? 'index.html' : decodeURIComponent(q.url));
    if (q.url.endsWith('fichiers.csv')) return r.end(csv([['fichier', 'etat', 'octets', 'sha256', 'date', 'adresse'], [notice.fichier, 'ok', 1, '', DAY, notice.adresse]]));
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    if (f.endsWith('.html')) r.setHeader('content-type', 'text/html');
    r.end(fs.readFileSync(f));
  });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 375, height: 800 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => /583 annonces/.test(document.querySelector('#count').textContent));
  await p.fill('[name=q]', 'medecin guelmim 2027');
  eq.equal(await p.locator('.item').count(), 1);
  eq.match(await p.locator('.item').innerText(), /Médecin 1er grade[\s\S]*Guelmim-Oued Noun[\s\S]*8 postes/);
  eq.match(await p.locator('.docs a').first().getAttribute('href'), /raw\/main\/docs\/concours\/medical\/2027\//);
  await p.fill('[name=q]', '');
  await p.selectOption('[name=rubrique]', 'Mutations');
  eq.equal(await p.locator('.item').count(), 30);
  eq.equal(await p.locator('#years').isVisible(), false);
  eq.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  eq.deepEqual(errors, []);
  await b.close();
  s.close();
});
